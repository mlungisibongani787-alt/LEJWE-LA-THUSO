const DB_NAME = 'bmn-nexus-workspace';
const DB_VERSION = 1;
const STORE_DOCUMENTS = 'documents';

const state = {
  db: null,
  memoryDocuments: new Map(),
  storageMode: 'starting',
  pdfjs: null,
  currentPdf: null,
  currentDocument: null,
  currentPage: 1,
  zoom: 1,
  rotation: 0,
  renderTask: null,
  renderToken: 0,
  documents: [],
  activeView: 'home',
  searchTimer: null,
  hasUnsavedChanges: false,
  saveBeforeLeave: null,
  pendingView: null,
  navigationLocked: false
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function toast(message, type = 'success') {
  const region = $('#toastRegion');
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : ''}`;
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => item.remove(), 3800);
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
}

function safeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_DOCUMENTS)) {
        const store = db.createObjectStore(STORE_DOCUMENTS, { keyPath: 'id' });
        store.createIndex('lastOpened', 'lastOpened', { unique: false });
        store.createIndex('starred', 'starred', { unique: false });
        store.createIndex('name', 'name', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local document storage.'));
    request.onblocked = () => reject(new Error('Local storage upgrade is blocked by another open BMN NEXUS tab. Close other tabs and retry.'));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('Database transaction failed.'));
    transaction.onabort = () => reject(transaction.error || new Error('Database transaction was cancelled.'));
  });
}

async function dbGetAll() {
  if (!state.db) return [...state.memoryDocuments.values()];
  try {
    const tx = state.db.transaction(STORE_DOCUMENTS, 'readonly');
    const request = tx.objectStore(STORE_DOCUMENTS).getAll();
    const result = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(tx);
    result.forEach(record => state.memoryDocuments.set(record.id, record));
    return result;
  } catch (error) {
    console.warn('IndexedDB read failed; using in-memory workspace.', error);
    state.storageMode = 'memory';
    return [...state.memoryDocuments.values()];
  }
}

async function dbGet(id) {
  if (!state.db) return state.memoryDocuments.get(id) || null;
  try {
    const tx = state.db.transaction(STORE_DOCUMENTS, 'readonly');
    const request = tx.objectStore(STORE_DOCUMENTS).get(id);
    const result = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(tx);
    if (result) state.memoryDocuments.set(id, result);
    return result;
  } catch (error) {
    console.warn('IndexedDB lookup failed; using in-memory workspace.', error);
    state.storageMode = 'memory';
    return state.memoryDocuments.get(id) || null;
  }
}

async function dbPut(record) {
  state.memoryDocuments.set(record.id, record);
  if (!state.db) return;
  try {
    const tx = state.db.transaction(STORE_DOCUMENTS, 'readwrite');
    tx.objectStore(STORE_DOCUMENTS).put(record);
    await transactionDone(tx);
  } catch (error) {
    console.warn('IndexedDB save failed; document remains available for this session.', error);
    state.storageMode = 'memory';
    toast('Browser storage is unavailable. This PDF remains open for this session only.', 'error');
  }
}

async function dbClear() {
  state.memoryDocuments.clear();
  if (!state.db) return;
  try {
    const tx = state.db.transaction(STORE_DOCUMENTS, 'readwrite');
    tx.objectStore(STORE_DOCUMENTS).clear();
    await transactionDone(tx);
  } catch (error) {
    console.warn('IndexedDB clear failed.', error);
    state.storageMode = 'memory';
  }
}

async function rememberFile(file) {
  const id = `${file.name.toLowerCase()}-${file.size}-${file.lastModified}`;
  const previous = await dbGet(id);
  const record = {
    id,
    name: file.name,
    size: file.size,
    type: file.type || 'application/pdf',
    lastModified: file.lastModified,
    lastOpened: Date.now(),
    starred: Boolean(previous?.starred),
    blob: file,
    pageCount: previous?.pageCount || null
  };
  await dbPut(record);
  await refreshDocuments();
  return record;
}

async function updateDocument(record) {
  await dbPut(record);
  await refreshDocuments();
}

async function refreshDocuments() {
  // Rebuild the in-memory index from IndexedDB (or the memory fallback) and
  // refresh every library surface. This function is required by file upload.
  const records = await dbGetAll();
  state.documents = records
    .filter(record => record && typeof record.name === 'string' && record.id)
    .sort((a, b) => (Number(b.lastOpened) || 0) - (Number(a.lastOpened) || 0));
  renderDocumentLists($('#globalSearch')?.value || '');
  await updateStorageStatus();
  return state.documents;
}

function renderDocumentLists(query = '') {
  const normalized = query.trim().toLowerCase();
  const matches = state.documents.filter(doc => (Number(doc.lastOpened) > 0 || doc.starred) && doc.name.toLowerCase().includes(normalized));
  const recent = matches.slice(0, 8);
  const starred = matches.filter(doc => doc.starred);
  $('#homeRecent').innerHTML = recent.length ? recent.map(documentRow).join('') : emptyMarkup('No matching recent documents', 'Open a PDF to add it to your recent files.');
  $('#recentList').innerHTML = matches.length ? matches.map(documentRow).join('') : emptyMarkup('No recent documents', 'Choose Open PDF to get started.');
  $('#starredList').innerHTML = starred.length ? starred.map(documentRow).join('') : emptyMarkup('No starred documents', 'Use the star beside a document to save it here.');
  bindDocumentRows();
}

function documentRow(doc) {
  return `<div class="document-row" data-document-id="${safeText(doc.id)}">
    <div class="file-icon">PDF</div>
    <button class="file-meta document-open" data-open-document="${safeText(doc.id)}" title="Open ${safeText(doc.name)}"><strong>${safeText(doc.name)}</strong><small>Opened ${formatDate(doc.lastOpened)} · ${doc.pageCount ? `${doc.pageCount} pages · ` : ''}${formatBytes(doc.size)}</small></button>
    <span class="file-size">${formatBytes(doc.size)}</span>
    <button class="row-action ${doc.starred ? 'starred' : ''}" data-star-document="${safeText(doc.id)}" aria-label="${doc.starred ? 'Remove star from' : 'Star'} ${safeText(doc.name)}">${doc.starred ? '★' : '☆'}</button>
  </div>`;
}

function emptyMarkup(title, description) {
  return `<div class="empty-state"><span class="empty-icon">▤</span><strong>${safeText(title)}</strong><p>${safeText(description)}</p></div>`;
}

function bindDocumentRows() {
  $$('[data-open-document]').forEach(button => {
    button.addEventListener('click', () => openStoredDocument(button.dataset.openDocument));
  });
  $$('[data-star-document]').forEach(button => {
    button.addEventListener('click', async () => {
      const record = await dbGet(button.dataset.starDocument);
      if (!record) return;
      record.starred = !record.starred;
      await updateDocument(record);
      toast(record.starred ? 'Added to Starred files.' : 'Removed from Starred files.');
      if (state.currentDocument?.id === record.id) syncViewerStar();
    });
  });
}

async function loadPdfEngine() {
  if (state.pdfjs) return state.pdfjs;
  const pdfjs = window.pdfjsLib;
  if (!pdfjs || typeof pdfjs.getDocument !== 'function') {
    throw new Error('PDF.js did not load. Check your internet connection and refresh the page.');
  }
  // Disable workers for file:/// compatibility. PDF.js then parses in the main
  // thread and does not request a cross-origin worker script.
  pdfjs.disableWorker = true;
  if (pdfjs.GlobalWorkerOptions) pdfjs.GlobalWorkerOptions.workerSrc = '';
  state.pdfjs = pdfjs;
  return pdfjs;
}

async function openPdfFile(file) {
  if (!file) return;
  const looksLikePdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!looksLikePdf) {
    toast(`“${file.name}” is not a PDF file. Choose a file ending in .pdf.`, 'error');
    return;
  }
  if (file.size === 0) {
    toast('This PDF file is empty.', 'error');
    return;
  }
  try {
    showView('viewer');
    $('#viewerLoading').classList.remove('hidden');
    $('#viewerEmpty').classList.add('hidden');
    const record = await rememberFile(file);
    await loadDocumentRecord(record);
  } catch (error) {
    $('#viewerLoading').classList.add('hidden');
    $('#viewerEmpty').classList.remove('hidden');
    $('#pdfCanvas').style.display = 'none';
    toast(error.message || 'Unable to open this PDF.', 'error');
  }
}

async function openStoredDocument(id) {
  try {
    const record = await dbGet(id);
    if (!record?.blob) throw new Error('The saved PDF data is unavailable. Please open the original file again.');
    record.lastOpened = Date.now();
    await dbPut(record);
    await refreshDocuments();
    showView('viewer');
    $('#viewerLoading').classList.remove('hidden');
    await loadDocumentRecord(record);
  } catch (error) {
    $('#viewerLoading').classList.add('hidden');
    toast(error.message || 'Unable to reopen this PDF.', 'error');
  }
}

async function loadDocumentRecord(record) {
  const pdfjs = await loadPdfEngine();
  if (state.currentPdf?.destroy) {
    try { await state.currentPdf.destroy(); } catch { /* previous document may already be released */ }
  }
  state.currentPdf = null;
  state.currentDocument = record;
  state.currentPage = 1;
  state.zoom = 1;
  state.rotation = 0;
  const bytes = new Uint8Array(await record.blob.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data: bytes, disableWorker: true });
  const pdf = await loadingTask.promise;
  state.currentPdf = pdf;
  record.pageCount = pdf.numPages;
  await dbPut(record);
  $('#viewerFileName').textContent = record.name;
  $('#pageTotal').textContent = `/ ${pdf.numPages}`;
  $('#pageNumber').value = '1';
  $('#infoPages').textContent = String(pdf.numPages);
  $('#infoSize').textContent = formatBytes(record.size);
  $('#thumbnailCount').textContent = String(pdf.numPages);
  $('#pdfCanvas').style.display = 'block';
  $('#viewerEmpty').classList.add('hidden');
  $('#viewerLoading').classList.add('hidden');
  syncViewerStar();
  await renderPage(1);
  await renderThumbnails();
  await refreshDocuments();
  toast(`Opened ${record.name}`);
}

function syncViewerStar() {
  const button = $('#viewerStar');
  if (!state.currentDocument) return;
  button.textContent = state.currentDocument.starred ? '★' : '☆';
  button.classList.toggle('is-starred', Boolean(state.currentDocument.starred));
  button.setAttribute('aria-label', state.currentDocument.starred ? 'Remove star' : 'Star document');
}

async function renderPage(pageNumber) {
  if (!state.currentPdf) return;
  const page = Math.min(Math.max(1, Number(pageNumber) || 1), state.currentPdf.numPages);
  state.currentPage = page;
  const token = ++state.renderToken;
  if (state.renderTask) {
    try { state.renderTask.cancel(); } catch { /* render already completed */ }
  }
  const pdfPage = await state.currentPdf.getPage(page);
  if (token !== state.renderToken) return;
  const viewport = pdfPage.getViewport({ scale: state.zoom, rotation: state.rotation });
  const canvas = $('#pdfCanvas');
  const context = canvas.getContext('2d', { alpha: false });
  const outputScale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewport.width * outputScale);
  canvas.height = Math.floor(viewport.height * outputScale);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;
  const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;
  state.renderTask = pdfPage.render({ canvasContext: context, viewport, transform, background: '#ffffff' });
  try { await state.renderTask.promise; } catch (error) { if (error?.name !== 'RenderingCancelledException') throw error; }
  if (token !== state.renderToken) return;
  $('#pageNumber').value = String(page);
  $('#zoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
  $$('.thumbnail-item').forEach(item => item.classList.toggle('active', Number(item.dataset.page) === page));
}

async function renderThumbnails() {
  const container = $('#thumbnailList');
  container.replaceChildren();
  if (!state.currentPdf) return;
  const pdf = state.currentPdf;
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const item = document.createElement('button');
    item.className = `thumbnail-item ${number === state.currentPage ? 'active' : ''}`;
    item.dataset.page = String(number);
    item.type = 'button';
    item.setAttribute('aria-label', `Go to page ${number}`);
    const canvas = document.createElement('canvas');
    const label = document.createElement('span');
    label.textContent = `Page ${number}`;
    item.append(canvas, label);
    item.addEventListener('click', () => renderPage(number).catch(error => toast(error.message, 'error')));
    container.append(item);
    try {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 0.19 });
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.ceil(viewport.width * scale);
      canvas.height = Math.ceil(viewport.height * scale);
      canvas.style.width = `${Math.ceil(viewport.width)}px`;
      canvas.style.height = `${Math.ceil(viewport.height)}px`;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport, transform: scale !== 1 ? [scale, 0, 0, scale, 0, 0] : null }).promise;
    } catch (error) {
      label.textContent = `Page ${number} (preview unavailable)`;
    }
  }
}

function routeForView(viewName) {
  if (viewName === 'tool') {
    const toolId = window.BMN_NEXUS && window.BMN_NEXUS.activeToolId;
    return `#/tool/${encodeURIComponent(toolId || 'edit-pdf')}`;
  }
  return `#/${encodeURIComponent(viewName)}`;
}

function viewFromLocation() {
  const hash = window.location.hash;
  const toolMatch = hash.match(/^#\/tool\/([^/?#]+)/);
  if (toolMatch) {
    const toolId = decodeURIComponent(toolMatch[1]);
    window.BMN_NEXUS = window.BMN_NEXUS || {};
    window.BMN_NEXUS.activeToolId = toolId;
    return 'tool';
  }
  const match = hash.match(/^#\/([^/?#]+)/);
  if (!match) return 'home';
  const candidate = decodeURIComponent(match[1]);
  return document.querySelector(`[data-view="${CSS.escape(candidate)}"]`) ? candidate : 'home';
}

function closeTransientPanels() {
  const sidebar = $('#sidebar');
  if (sidebar) sidebar.classList.remove('open');
  $$('.popover.open, [data-transient-panel].open').forEach(panel => panel.classList.remove('open'));
}

function createUnsavedDialog() {
  let dialog = $('#navigationGuard');
  if (dialog) return dialog;
  dialog = document.createElement('div');
  dialog.id = 'navigationGuard';
  dialog.className = 'navigation-guard';
  dialog.hidden = true;
  dialog.innerHTML = `
    <div class="navigation-guard__backdrop" data-guard-cancel></div>
    <section class="navigation-guard__dialog" role="dialog" aria-modal="true" aria-labelledby="navigationGuardTitle">
      <h2 id="navigationGuardTitle">Unsaved changes</h2>
      <p>Save your changes before leaving this tool?</p>
      <div class="navigation-guard__actions">
        <button type="button" class="button button-secondary" data-guard-cancel>Cancel</button>
        <button type="button" class="button button-danger" data-guard-discard>Discard</button>
        <button type="button" class="button button-primary" data-guard-save>Save</button>
      </div>
    </section>`;
  document.body.append(dialog);
  dialog.addEventListener('click', async event => {
    if (event.target.closest('[data-guard-cancel]')) {
      state.pendingView = null;
      dialog.hidden = true;
      if (viewFromLocation() !== state.activeView) history.replaceState({ bmnView: state.activeView }, '', routeForView(state.activeView));
      return;
    }
    if (event.target.closest('[data-guard-discard]')) {
      state.hasUnsavedChanges = false;
      dialog.hidden = true;
      const next = state.pendingView;
      state.pendingView = null;
      if (next) showView(next, { bypassGuard: true });
      return;
    }
    if (event.target.closest('[data-guard-save]')) {
      const saveButton = event.target.closest('[data-guard-save]');
      saveButton.disabled = true;
      try {
        if (typeof state.saveBeforeLeave !== 'function') {
          toast('This tool has no save handler yet. Use Discard or Cancel.', 'error');
          return;
        }
        await state.saveBeforeLeave();
        state.hasUnsavedChanges = false;
        dialog.hidden = true;
        const next = state.pendingView;
        state.pendingView = null;
        if (next) showView(next, { bypassGuard: true });
      } catch (error) {
        toast(`Save failed: ${error.message || error}`, 'error');
      } finally {
        saveButton.disabled = false;
      }
    }
  });
  return dialog;
}

function showView(viewName, options = {}) {
  const view = document.querySelector(`[data-view="${CSS.escape(viewName)}"]`);
  if (!view) return false;
  if (viewName !== state.activeView && state.hasUnsavedChanges && !options.bypassGuard) {
    state.pendingView = viewName;
    createUnsavedDialog().hidden = false;
    return false;
  }

  state.activeView = viewName;
  $$('.view').forEach(section => {
    const active = section === view;
    section.classList.toggle('active', active);
    section.setAttribute('aria-hidden', String(!active));
    if ('inert' in section) section.inert = !active;
  });
  $$('[data-nav]').forEach(button => {
    const active = button.dataset.nav === viewName;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $$('[data-tool]').forEach(button => {
    const activeTool = viewName === 'tool' && button.dataset.tool === (window.BMN_NEXUS && window.BMN_NEXUS.activeToolId);
    button.classList.toggle('active', activeTool);
    if (activeTool) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
  });
  const titles = { home: 'Home', recent: 'Recent files', starred: 'Starred files', 'all-tools': 'All tools', viewer: 'PDF Editor', tool: 'PDF tools', settings: 'Settings', help: 'Help & support' };
  const title = $('#pageTitle');
  if (title) title.textContent = viewName === 'tool' ? ($('#toolTitle')?.textContent || 'PDF tool') : (titles[viewName] || 'Workspace');
  closeTransientPanels();

  if (options.replace) {
    history.replaceState({ bmnView: viewName }, '', routeForView(viewName));
  } else if (!options.fromHistory && window.location.hash !== routeForView(viewName)) {
    history.pushState({ bmnView: viewName }, '', routeForView(viewName));
  }

  if (viewName === 'home' || viewName === 'recent' || viewName === 'starred') renderDocumentLists($('#globalSearch')?.value || '');
  if (viewName === 'viewer' && state.currentPdf) {
    requestAnimationFrame(() => renderPage(state.currentPage).catch(error => toast(error.message, 'error')));
  }
  return true;
}

function bindRouter() {
  window.addEventListener('popstate', () => {
    const target = viewFromLocation();
    if (target === 'tool' && window.BMN_NEXUS_TOOLS && window.BMN_NEXUS.activeToolId) { window.BMN_NEXUS_TOOLS.open(window.BMN_NEXUS.activeToolId); return; }
    if (!showView(target, { fromHistory: true })) history.replaceState({ bmnView: state.activeView }, '', routeForView(state.activeView));
  });
  // Support direct links and manual hash changes without opening another tab.
  window.addEventListener('hashchange', () => {
    const target = viewFromLocation();
    if (target === 'tool' && window.BMN_NEXUS_TOOLS && window.BMN_NEXUS.activeToolId) { window.BMN_NEXUS_TOOLS.open(window.BMN_NEXUS.activeToolId); return; }
    if (target !== state.activeView) showView(target, { fromHistory: true });
  });
  window.BMN_NEXUS = window.BMN_NEXUS || {};
  window.BMN_NEXUS.setUnsavedChanges = (dirty, saveHandler = null) => {
    state.hasUnsavedChanges = Boolean(dirty);
    state.saveBeforeLeave = typeof saveHandler === 'function' ? saveHandler : null;
  };
  window.BMN_NEXUS.navigate = viewName => showView(viewName);
  window.BMN_NEXUS.toast = toast;
  window.BMN_NEXUS.rememberFile = rememberFile;
  window.BMN_NEXUS.openPdfFile = openPdfFile;
}

function openBatchSigning() {
  // This navigates to the original source file. Its contents are not imported,
  // rewritten, restyled or modified by the BMN NEXUS foundation code.
  window.location.assign('tools/batch-signing/batch-signing.html');
}

function bindNavigation() {
  // Do not suppress rapid clicks globally: page navigation and zoom controls must remain responsive.
  $$('[data-nav]').forEach(button => button.addEventListener('click', () => showView(button.dataset.nav)));
  $$('[data-action="open-pdf"]').forEach(button => button.addEventListener('click', () => $('#pdfFileInput').click()));
  $$('[data-action="open-batch"]').forEach(button => button.addEventListener('click', openBatchSigning));
  // Tool routes are bound by js/tools.js; unsupported tools remain disabled. 
}

function bindFileOpeners() {
  const picker = $('#pdfFileInput');
  const openPicker = () => {
    if (!picker) { toast('The PDF file picker is missing from the page.', 'error'); return; }
    picker.click();
  };
  ['openFileTop', 'openFileHero', 'heroChooseFile'].forEach(id => {
    const button = $(`#${id}`);
    if (button) button.addEventListener('click', openPicker);
  });
  if (picker) picker.addEventListener('change', async event => {
    const [file] = event.target.files || [];
    if (file) await openPdfFile(file);
    event.target.value = '';
  });
}

function bindViewerControls() {
  $('#prevPage').addEventListener('click', () => renderPage(state.currentPage - 1).catch(error => toast(error.message, 'error')));
  $('#nextPage').addEventListener('click', () => renderPage(state.currentPage + 1).catch(error => toast(error.message, 'error')));
  $('#pageNumber').addEventListener('change', event => renderPage(event.target.value).catch(error => toast(error.message, 'error')));
  $('#zoomIn').addEventListener('click', () => { state.zoom = Math.min(4, state.zoom + 0.15); renderPage(state.currentPage).catch(error => toast(error.message, 'error')); });
  $('#zoomOut').addEventListener('click', () => { state.zoom = Math.max(0.25, state.zoom - 0.15); renderPage(state.currentPage).catch(error => toast(error.message, 'error')); });
  $('#fitWidth').addEventListener('click', async () => {
    if (!state.currentPdf) return;
    const page = await state.currentPdf.getPage(state.currentPage);
    const viewport = page.getViewport({ scale: 1, rotation: state.rotation });
    const available = $('#pdfStage').clientWidth - 55;
    state.zoom = Math.max(0.25, Math.min(4, available / viewport.width));
    await renderPage(state.currentPage);
  });
  $('#rotatePage').addEventListener('click', () => { state.rotation = (state.rotation + 90) % 360; renderPage(state.currentPage).catch(error => toast(error.message, 'error')); });
  $('#closeDocument').addEventListener('click', async () => {
    if (state.currentPdf?.destroy) await state.currentPdf.destroy();
    state.currentPdf = null;
    state.currentDocument = null;
    $('#pdfCanvas').style.display = 'none';
    $('#thumbnailList').replaceChildren();
    $('#viewerEmpty').classList.remove('hidden');
    showView('home');
  });
  $('#viewerStar').addEventListener('click', async () => {
    if (!state.currentDocument) return;
    state.currentDocument.starred = !state.currentDocument.starred;
    await updateDocument(state.currentDocument);
    syncViewerStar();
    toast(state.currentDocument.starred ? 'Added to Starred files.' : 'Removed from Starred files.');
  });
  $('#downloadPdf').addEventListener('click', () => {
    if (!state.currentDocument?.blob) return;
    downloadBlob(state.currentDocument.blob, state.currentDocument.name);
  });
  $('#printPdf').addEventListener('click', () => {
    if (!state.currentDocument?.blob) return;
    const url = URL.createObjectURL(state.currentDocument.blob);
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed'; frame.style.width = '1px'; frame.style.height = '1px'; frame.style.opacity = '0';
    frame.src = url;
    document.body.append(frame);
    frame.onload = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch { toast('Printing was blocked by the browser. Download the PDF and print it from your PDF reader.', 'error'); } window.setTimeout(() => { URL.revokeObjectURL(url); frame.remove(); }, 60000); };
  });
  $('#focusDocSearch').addEventListener('click', () => $('#documentSearch').focus());
  $('#searchDocument').addEventListener('click', searchCurrentDocument);
  $('#documentSearch').addEventListener('keydown', event => { if (event.key === 'Enter') searchCurrentDocument(); });
}

async function searchCurrentDocument() {
  if (!state.currentPdf) { toast('Open a PDF before searching.', 'error'); return; }
  const term = $('#documentSearch').value.trim().toLowerCase();
  if (!term) { toast('Enter text to search for.', 'error'); return; }
  const pdf = state.currentPdf;
  for (let pageNumber = state.currentPage; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items.map(item => item.str || '').join(' ').toLowerCase();
    if (text.includes(term)) {
      await renderPage(pageNumber);
      toast(`Found “${$('#documentSearch').value}” on page ${pageNumber}.`);
      return;
    }
  }
  for (let pageNumber = 1; pageNumber < state.currentPage; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items.map(item => item.str || '').join(' ').toLowerCase();
    if (text.includes(term)) {
      await renderPage(pageNumber);
      toast(`Found “${$('#documentSearch').value}” on page ${pageNumber}.`);
      return;
    }
  }
  toast(`“${$('#documentSearch').value}” was not found in this PDF.`, 'error');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function bindGlobalSearch() {
  $('#globalSearch').addEventListener('input', event => {
    window.clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(() => {
      const query = event.target.value.trim().toLowerCase();
      renderDocumentLists(event.target.value);
      $$('#toolCatalog [data-tool]').forEach(card => {
        const haystack = `${card.textContent} ${card.dataset.tool || ''}`.toLowerCase();
        card.hidden = Boolean(query) && !haystack.includes(query);
      });
    }, 120);
  });
  $('#globalSearch').addEventListener('keydown', event => {
    if (event.key === 'Enter') showView('recent');
    if (event.key === 'Escape') { event.target.value = ''; renderDocumentLists(); event.target.blur(); }
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); $('#globalSearch').focus();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
      event.preventDefault(); $('#pdfFileInput').click();
    }
  });
}

function bindDragAndDrop() {
  let dragDepth = 0;
  const overlay = $('#dropOverlay');
  window.addEventListener('dragenter', event => {
    if (![...event.dataTransfer.types].includes('Files')) return;
    event.preventDefault(); dragDepth += 1; overlay.classList.remove('hidden');
  });
  window.addEventListener('dragover', event => { if ([...event.dataTransfer.types].includes('Files')) event.preventDefault(); });
  window.addEventListener('dragleave', event => {
    event.preventDefault(); dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) overlay.classList.add('hidden');
  });
  window.addEventListener('drop', async event => {
    event.preventDefault(); dragDepth = 0; overlay.classList.add('hidden');
    const files = [...(event.dataTransfer.files || [])];
    if (state.activeView === 'tool' && window.BMN_NEXUS && window.BMN_NEXUS.activeToolId) {
      const picker = $('#toolFiles');
      if (picker) {
        const accepted = files.filter(file => {
          const ext = file.name.toLowerCase();
          return picker.accept.split(',').some(rule => rule.startsWith('.') ? ext.endsWith(rule.toLowerCase()) : (rule.endsWith('/*') ? file.type.startsWith(rule.slice(0,-1)) : file.type === rule));
        });
        if (accepted.length) { const transfer = new DataTransfer(); accepted.forEach(file => transfer.items.add(file)); picker.files = transfer.files; picker.dispatchEvent(new Event('change', {bubbles:true})); toast(`${accepted.length} file(s) added to ${window.BMN_NEXUS.activeToolId}.`); return; }
      }
    }
    const pdf = files.find(file => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
    if (pdf) await openPdfFile(pdf); else if (files.length) toast('No dropped file matches this tool.', 'error');
  });
}

function bindSettings() {
  $('#clearRecent').addEventListener('click', async () => {
    const records = await dbGetAll();
    for (const record of records) { record.lastOpened = 0; await dbPut(record); }
    await refreshDocuments();
    toast('Recent history cleared. Starred files and saved PDFs were retained.');
  });
  $('#clearWorkspace').addEventListener('click', async () => {
    const confirmed = window.confirm('Delete all locally saved PDF files, recent history and starred files from this browser? This cannot be undone.');
    if (!confirmed) return;
    if (state.currentPdf?.destroy) await state.currentPdf.destroy();
    state.currentPdf = null; state.currentDocument = null;
    await dbClear(); await refreshDocuments();
    $('#pdfCanvas').style.display = 'none'; $('#thumbnailList').replaceChildren();
    $('#viewerEmpty').classList.remove('hidden');
    toast('Local workspace data cleared.');
  });
}

async function updateStorageStatus() {
  const count = state.documents.length;
  const bytes = state.documents.reduce((sum, doc) => sum + (doc.size || 0), 0);
  const text = `${count} saved PDF${count === 1 ? '' : 's'} · ${formatBytes(bytes)}`;
  $('#storageStatus').textContent = `Storage status: ${text}`;
  $('#footerStorage').textContent = text;
}

function bindSidebar() {
  $('#menuToggle').addEventListener('click', () => $('#sidebar').classList.add('open'));
  $('#sidebarClose').addEventListener('click', () => $('#sidebar').classList.remove('open'));
  document.addEventListener('click', event => {
    if (window.innerWidth > 900) return;
    const sidebar = $('#sidebar');
    if (sidebar.classList.contains('open') && !sidebar.contains(event.target) && !event.target.closest('#menuToggle')) sidebar.classList.remove('open');
  });
}

async function init() {
  // Bind controls first: an IndexedDB error must never disable file opening.
  try {
    bindRouter();
    // Essential workspace controls must never depend on the optional tool bundle.
    bindNavigation(); bindFileOpeners(); bindViewerControls();
    bindGlobalSearch(); bindDragAndDrop(); bindSettings(); bindSidebar();
    showView(viewFromLocation(), { replace: true });
  } catch (error) {
    console.error('BMN NEXUS interface binding failed:', error);
    toast(`Interface setup failed: ${error.message}`, 'error');
    return;
  }
  // js/tools.js is loaded as a classic script after this file in index.html.
  // Its global namespace is available without ES module or file:// imports.
  try {
    state.db = await openDatabase();
    state.storageMode = 'indexeddb';
    await refreshDocuments();
    $('#storageStatus').textContent = 'Storage status: IndexedDB ready';
    $('#footerStorage').textContent = 'Local storage ready';
  } catch (error) {
    console.warn('IndexedDB unavailable; session-only mode enabled.', error);
    state.db = null; state.storageMode = 'memory';
    await refreshDocuments();
    $('#storageStatus').textContent = 'Storage status: session-only mode';
    $('#footerStorage').textContent = 'Session-only storage';
    toast('Local database is unavailable. You can still open PDFs in this session.', 'error');
  }
}

init();
