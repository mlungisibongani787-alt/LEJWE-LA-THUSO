const toolDefinitions = {
  'create-pdf': { title:'Create PDF', description:'Create a PDF from text or image files.', accept:'image/png,image/jpeg,.png,.jpg,.jpeg', multiple:true, fields:'create' },
  'combine-files': { title:'Combine files', description:'Merge selected PDFs in the order shown by the file picker.', accept:'.pdf,application/pdf', multiple:true, fields:'combine' },
  'organize-pages': { title:'Organize pages', description:'Extract selected pages, remove pages, reorder pages or rotate the complete document.', accept:'.pdf,application/pdf', multiple:false, fields:'organize' },
  'watermark': { title:'Watermark', description:'Apply a text watermark to every page of a PDF.', accept:'.pdf,application/pdf', multiple:false, fields:'watermark' },
  'headers-footers': { title:'Headers & footers', description:'Add text, page numbers and dates to each page.', accept:'.pdf,application/pdf', multiple:false, fields:'headers' },
  'bates-numbering': { title:'Bates numbering', description:'Add sequential Bates identifiers to every page.', accept:'.pdf,application/pdf', multiple:false, fields:'bates' },
  'fill-sign': { title:'Fill & Sign', description:'Place typed or uploaded signatures, text, checkmarks and dates on selected pages.', accept:'.pdf,application/pdf', multiple:false, fields:'fill-sign' },
  'dated-stamps': { title:'Dated stamps', description:'Apply a dated, approved or signed stamp to selected pages.', accept:'.pdf,application/pdf', multiple:false, fields:'dated-stamps' },
  'protect-pdf': { title:'Protect PDF', description:'Check protection support before creating an encrypted PDF.', accept:'.pdf,application/pdf', multiple:false, fields:'protect' },
  'compress-pdf': { title:'Compress PDF', description:'Rasterize pages at a chosen image quality to reduce image-heavy PDF size.', accept:'.pdf,application/pdf', multiple:false, fields:'compress' },
  'redact': { title:'Redact PDF', description:'Permanently remove selected page content by replacing affected pages with flattened raster images containing black redaction regions.', accept:'.pdf,application/pdf', multiple:false, fields:'redact' },
  'compare-files': { title:'Compare files', description:'Compare extracted text from two PDFs and report added and removed text.', accept:'.pdf,application/pdf', multiple:true, fields:'compare' },
  'action-wizard': { title:'Action Wizard', description:'Run a sequence of local PDF operations in order.', accept:'.pdf,application/pdf', multiple:false, fields:'wizard' },
  'scan-ocr': { title:'Scan & OCR', description:'Recognize text on each page of a scanned PDF using Tesseract.js.', accept:'.pdf,application/pdf', multiple:false, fields:'ocr' },
  'convert-pdf': { title:'Convert PDF', description:'Convert PDFs, images, text and HTML using local browser processing.', accept:'.pdf,.png,.jpg,.jpeg,.webp,.txt,.html,.htm,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/html', multiple:true, fields:'convert' },
  'comment': { title:'Comment', description:'Add a visible comment note to selected PDF pages.', accept:'.pdf,application/pdf', multiple:false, fields:'comment' },
  'edit-pdf': { title:'Edit PDF', description:'Visually add and position text, drawings, shapes and images on PDF pages.', accept:'.pdf,application/pdf', multiple:false, fields:'visual-editor' }
};
let activeTool = null;
const toolEl = id => document.getElementById(id);
function toolOptionsMarkup(type) {
  if (type === 'create') return `<label class="tool-field-label" for="toolText">Text content (optional)</label><textarea id="toolText" rows="7" placeholder="Type text to place in the PDF. You may also select JPG or PNG images above."></textarea>`;
  if (type === 'combine') return `<p class="tool-help">Choose at least two PDFs. The selection order is the merge order.</p>`;
  if (type === 'organize') return `<label class="tool-field-label" for="pageOperation">Operation</label><select id="pageOperation"><option value="extract">Extract page range into a new PDF</option><option value="delete">Delete page range</option><option value="rotate">Rotate all pages</option><option value="reorder">Reorder all pages</option></select><label class="tool-field-label" for="pageRange">Pages / order</label><input id="pageRange" type="text" placeholder="Example: 1,3-5 (or 3,1,2 for reorder)"><p class="tool-help">Page numbers start at 1. For rotate, enter 90, 180 or 270 in this field.</p>`;
  if (type === 'watermark') return `<label class="tool-field-label" for="watermarkText">Watermark text</label><input id="watermarkText" value="CONFIDENTIAL" maxlength="80"><label class="tool-field-label" for="watermarkOpacity">Opacity</label><input id="watermarkOpacity" type="range" min="0.08" max="0.5" step="0.02" value="0.18">`;
  if (type === 'headers') return `<label class="tool-field-label" for="headerText">Header text (optional)</label><input id="headerText" maxlength="120" placeholder="Organisation / document title"><label class="tool-field-label" for="footerText">Footer text (optional)</label><input id="footerText" maxlength="120" placeholder="Reference / footer text"><label class="tool-field-label" for="addPageNumbers"><input id="addPageNumbers" type="checkbox" checked> Add page numbers</label>`;
  if (type === 'bates') return `<label class="tool-field-label" for="batesPrefix">Prefix</label><input id="batesPrefix" maxlength="30" value="BMN-"><label class="tool-field-label" for="batesStart">Starting number</label><input id="batesStart" type="number" min="0" value="1"><label class="tool-field-label" for="batesDigits">Number of digits</label><input id="batesDigits" type="number" min="1" max="12" value="6"><label class="tool-field-label" for="batesPosition">Position</label><select id="batesPosition"><option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option><option value="top-right">Top right</option><option value="top-left">Top left</option></select>`;
  if (type === 'visual-editor') return '';
  if (type === 'fill-sign') return `<label class="tool-field-label" for="fillPage">Page number(s)</label><input id="fillPage" value="1" placeholder="1,2-3 or all"><label class="tool-field-label" for="fillText">Text to place (optional)</label><input id="fillText" maxlength="180" placeholder="Text, checkmark ✓ or date"><label class="tool-field-label" for="fillX">X position (PDF points from left)</label><input id="fillX" type="number" min="0" value="72"><label class="tool-field-label" for="fillY">Y position (PDF points from bottom)</label><input id="fillY" type="number" min="0" value="72"><label class="tool-field-label" for="fillSize">Font size</label><input id="fillSize" type="number" min="6" max="72" value="14"><label class="tool-field-label" for="signatureText">Typed signature (optional)</label><input id="signatureText" maxlength="100" placeholder="Type signer name"><label class="tool-field-label">Draw signature</label><canvas id="signaturePad" width="520" height="130" style="width:100%;max-width:520px;height:130px;border:1px solid #8a8a8a;background:#fff;touch-action:none;border-radius:8px"></canvas><button type="button" class="button button-secondary" id="clearSignaturePad">Clear drawn signature</button><label class="tool-field-label" for="signatureImage">Signature image (optional PNG/JPG)</label><input id="signatureImage" type="file" accept="image/png,image/jpeg"><p class="tool-help">A typed signature or uploaded image is a visible signature mark, not a certificate-based digital signature.</p>`;
  if (type === 'dated-stamps') return `<label class="tool-field-label" for="stampType">Stamp</label><select id="stampType"><option>APPROVED</option><option>SIGNED</option><option>RECEIVED</option><option>REVIEWED</option><option>CONFIDENTIAL</option><option>REJECTED</option></select><label class="tool-field-label" for="stampDate">Date</label><input id="stampDate" type="date" value="${new Date().toISOString().slice(0,10)}"><label class="tool-field-label" for="stampPages">Pages</label><input id="stampPages" value="all" placeholder="all or 1,3-5"><label class="tool-field-label" for="stampX">X position</label><input id="stampX" type="number" value="55"><label class="tool-field-label" for="stampY">Y position</label><input id="stampY" type="number" value="55">`;
  if (type === 'protect') return `<p class="tool-help">PDF-Lib 1.17.1 does not implement PDF-standard password encryption or permission encryption. Web Crypto encrypts arbitrary bytes, not a PDF that other PDF readers can open. This workspace will not create a misleading “protected” file. Use a compatible PDF encryption engine (for example, a server-side qpdf/Ghostscript workflow) for real password protection.</p><label class="tool-field-label" for="protectPassword">Password (not transmitted or stored)</label><input id="protectPassword" type="password" autocomplete="new-password" placeholder="Enter password to check your request"><p class="tool-help">Running this check explains the missing encryption engine and does not export an unencrypted file.</p>`;
  if (type === 'compress') return `<label class="tool-field-label" for="compressQuality">JPEG quality: <span id="compressQualityValue">55%</span></label><input id="compressQuality" type="range" min="20" max="90" value="55"><label class="tool-field-label" for="compressScale">Render scale</label><select id="compressScale"><option value="1">1× — smallest output, lower detail</option><option value="1.5" selected>1.5× — balanced</option><option value="2">2× — higher detail</option></select><p class="tool-help">This rewrites every page as a JPEG-backed page. It can reduce scanned/image PDFs but removes selectable text and may increase small/vector PDFs.</p>`;
  if (type === 'redact') return `<label class="tool-field-label" for="redactPages">Pages to redact</label><input id="redactPages" value="1" placeholder="1,3-5"><label class="tool-field-label" for="redactBoxes">Redaction rectangles (PDF points, x,y,width,height)</label><textarea id="redactBoxes" rows="4" placeholder="72,500,220,45&#10;72,420,180,30"></textarea><p class="tool-help">Coordinates use PDF points from the bottom-left of each page. Affected pages are fully rasterized, so underlying selectable text and vector objects on those pages are removed. Inspect the output carefully before sharing.</p>`;
  if (type === 'compare') return `<p class="tool-help">Choose exactly two PDFs. BMN NEXUS extracts text and reports added/removed words and page text. It does not claim pixel-perfect visual comparison.</p>`;
  if (type === 'ocr') return `<label class="tool-field-label" for="ocrPages">Pages to OCR</label><input id="ocrPages" value="all" placeholder="all or 1,2-4"><label class="tool-field-label" for="ocrLanguage">Language code</label><input id="ocrLanguage" value="eng" placeholder="eng"><p class="tool-help">Tesseract.js and language data are downloaded from jsDelivr on first use. OCR output is a text file, not a searchable-PDF reconstruction.</p>`;
  if (type === 'convert') return `<div class="convert-choice-grid"><label><input type="radio" name="convertMode" value="images" checked> PDF to Images (PNG / JPG, one page or all pages ZIP)</label><label><input type="radio" name="convertMode" value="text"> PDF to Text (.txt)</label><label><input type="radio" name="convertMode" value="html"> PDF to HTML</label><label><input type="radio" name="convertMode" value="docx"> PDF to Word (.docx, text only)</label><label><input type="radio" name="convertMode" value="xlsx"> PDF to Excel (.xlsx, text in rows)</label><label><input type="radio" name="convertMode" value="pptx"> PDF to PowerPoint (.pptx, one picture per page)</label><label><input type="radio" name="convertMode" value="images-pdf"> Images to PDF (JPG / PNG / WebP)</label><label><input type="radio" name="convertMode" value="text-pdf"> Text / HTML to PDF</label></div><label class="tool-field-label" for="convertPage">Page number (or 0 for all pages)</label><input id="convertPage" type="number" min="0" value="0"><label class="tool-field-label" for="convertFormat">Image format</label><select id="convertFormat"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option></select><label class="tool-field-label" for="convertScale">Render scale</label><select id="convertScale"><option value="1">1×</option><option value="1.5" selected>1.5×</option><option value="2">2×</option></select><p class="tool-help">Word and Excel copy the text, not images or exact layout. PowerPoint keeps the look, but the text is not editable.</p>`;
  if (type === 'comment') return `<label class="tool-field-label" for="commentPages">Pages</label><input id="commentPages" value="1" placeholder="all or 1,2-3"><label class="tool-field-label" for="commentText">Comment text</label><textarea id="commentText" rows="4" placeholder="Enter your comment"></textarea><label class="tool-field-label" for="commentX">X position (PDF points from left)</label><input id="commentX" type="number" value="48"><label class="tool-field-label" for="commentY">Y position (PDF points from bottom)</label><input id="commentY" type="number" value="48">`;
  if (type === 'wizard') return `<label class="tool-field-label" for="wizardSteps">Operations in order</label><select id="wizardSteps" multiple size="6"><option value="dated-stamps" selected>Dated stamp</option><option value="bates-numbering">Bates numbering</option><option value="watermark">Watermark</option><option value="headers-footers">Headers and footers</option><option value="compress-pdf">Compress (rasterize pages)</option></select><label class="tool-field-label" for="wizardStamp">Stamp text</label><input id="wizardStamp" value="APPROVED"><label class="tool-field-label" for="wizardDate">Stamp date</label><input id="wizardDate" type="date" value="${new Date().toISOString().slice(0,10)}"><label class="tool-field-label" for="wizardPrefix">Bates prefix</label><input id="wizardPrefix" value="BMN-"><label class="tool-field-label" for="wizardStart">Bates starting number</label><input id="wizardStart" type="number" min="0" value="1"><label class="tool-field-label" for="wizardWatermark">Watermark text</label><input id="wizardWatermark" value="CONFIDENTIAL"><label class="tool-field-label" for="wizardQuality">Compression quality</label><input id="wizardQuality" type="range" min="20" max="90" value="55">`;
  return '';
}
function openTool(toolId) {
  const definition = toolDefinitions[toolId];
  if (!definition) { window.BMN_NEXUS.toast('This operation is not included in this build.', 'error'); return; }
  activeTool = toolId;
  window.BMN_NEXUS = window.BMN_NEXUS || {}; window.BMN_NEXUS.activeToolId = toolId;
  toolEl('toolTitle').textContent = definition.title;
  toolEl('toolDescription').textContent = definition.description;
  const picker = toolEl('toolFiles');
  picker.accept = definition.accept;
  picker.multiple = definition.multiple;
  picker.value = '';
  toolEl('toolOptions').innerHTML = toolOptionsMarkup(definition.fields);
  const isVisualEditor = toolId === 'edit-pdf';
  toolEl('visualEditor').hidden = !isVisualEditor;
  toolEl('runTool').hidden = isVisualEditor;
  toolEl('toolOptions').hidden = isVisualEditor;
  toolEl('toolFiles').hidden = false;
  toolEl('toolFileHelp').textContent = isVisualEditor ? 'Choose a PDF to open the visual editor. Your original file is never overwritten.' : 'Select one or more source files. Files are processed locally in this browser.';
  if (isVisualEditor && window.BMN_NEXUS_EDITOR) window.BMN_NEXUS_EDITOR.reset();
  if (definition.fields === 'fill-sign') bindSignaturePad();
  toolEl('toolStatus').textContent = 'Ready.';
  toolEl('toolOutput').replaceChildren();
  toolEl('toolOutputHint').textContent = 'Your processed document will appear here.';
  window.BMN_NEXUS.navigate('tool');
}

function bindSignaturePad() {
  const canvas=toolEl('signaturePad');
  if(!canvas) return;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle='#142b53';ctx.lineWidth=2.6;ctx.lineCap='round';ctx.lineJoin='round';
  let drawing=false, ink=false;
  const point=event=>{const r=canvas.getBoundingClientRect();return{x:(event.clientX-r.left)*canvas.width/r.width,y:(event.clientY-r.top)*canvas.height/r.height};};
  canvas.addEventListener('pointerdown',event=>{drawing=true;ink=true;canvas.setPointerCapture(event.pointerId);const p=point(event);ctx.beginPath();ctx.moveTo(p.x,p.y);});
  canvas.addEventListener('pointermove',event=>{if(!drawing)return;const p=point(event);ctx.lineTo(p.x,p.y);ctx.stroke();});
  const stop=()=>{drawing=false;};
  canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
  toolEl('clearSignaturePad').addEventListener('click',()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ink=false;});
  canvas.dataset.hasInk='false';
  canvas.addEventListener('pointerup',()=>{if(ink)canvas.dataset.hasInk='true';});
}
async function loadPdfLib() {
  if (!window.PDFLib || typeof window.PDFLib.PDFDocument !== 'function') {
    throw new Error('pdf-lib did not load. Check your internet connection and refresh.');
  }
  return window.PDFLib;
}
function parsePageRange(value, total) {
  const pages = new Set();
  for (const part of value.split(',').map(x => x.trim()).filter(Boolean)) {
    const match = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) throw new Error(`Invalid page range item: ${part}`);
    const start = Number(match[1]), end = Number(match[2] || match[1]);
    if (start < 1 || end < start || end > total) throw new Error(`Page range ${part} is outside this document (1–${total}).`);
    for (let page = start; page <= end; page++) pages.add(page - 1);
  }
  if (!pages.size) throw new Error('Enter at least one page number.');
  return [...pages].sort((a,b)=>a-b);
}
function showToolDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.className = 'button button-primary';
  link.textContent = `Download ${filename}`;
  toolEl('toolOutput').replaceChildren(link);
  toolEl('toolOutputHint').textContent = `Finished · ${blob.size.toLocaleString()} bytes`;
  const save = document.createElement('button');
  save.type = 'button'; save.className = 'button button-secondary'; save.textContent = 'Save in local workspace';
  save.addEventListener('click', async () => {
    const file = new File([blob], filename, {type:'application/pdf',lastModified:Date.now()});
    await window.BMN_NEXUS.rememberFile(file);
    window.BMN_NEXUS.toast('Processed PDF saved in your local workspace.');
  });
  toolEl('toolOutput').append(save);
  // Keep the URL alive while the download link is displayed.
  link.addEventListener('click', () => window.setTimeout(()=>URL.revokeObjectURL(url), 30000), {once:true});
}

async function loadPdfJsForTools() {
  if (!window.pdfjsLib || typeof window.pdfjsLib.getDocument !== 'function') {
    throw new Error('PDF.js did not load. Check your internet connection and refresh.');
  }
  window.pdfjsLib.disableWorker = true;
  if (window.pdfjsLib.GlobalWorkerOptions) window.pdfjsLib.GlobalWorkerOptions.workerSrc = '';
  return window.pdfjsLib;
}
function selectedPageIndices(value, total) {
  if (String(value).trim().toLowerCase() === 'all') return Array.from({length:total},(_,i)=>i);
  return parsePageRange(value,total);
}
async function extractPdfPageText(pdfjs, file) {
  const pdf = await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),disableWorker:true}).promise;
  const pages=[];
  for(let n=1;n<=pdf.numPages;n++){
    const page=await pdf.getPage(n);
    const content=await page.getTextContent();
    pages.push(content.items.map(item=>item.str).join(' ').replace(/\s+/g,' ').trim());
  }
  await pdf.destroy();
  return pages;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function highlightWordChanges(left,right){
  const a=new Set(left.toLowerCase().match(/[\p{L}\p{N}_-]+/gu)||[]);
  const b=new Set(right.toLowerCase().match(/[\p{L}\p{N}_-]+/gu)||[]);
  const render=(text,other,kind)=>text.split(/(\s+)/).map(part=>{
    if(!part.trim())return part;
    const key=(part.toLowerCase().match(/[\p{L}\p{N}_-]+/u)||[])[0];
    return key&&!other.has(key)?`<mark class="diff-${kind}">${escapeHtml(part)}</mark>`:escapeHtml(part);
  }).join('');
  return {left:render(left,b,'removed'),right:render(right,a,'added')};
}
async function rasterizePdfPage(pdfjs, file, pageNumber, scale, quality, redactionRects=[]) {
  const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),disableWorker:true}).promise;
  const page=await pdf.getPage(pageNumber);
  const viewport=page.getViewport({scale});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width); canvas.height=Math.ceil(viewport.height);
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
  await page.render({canvasContext:ctx,viewport,background:'#ffffff'}).promise;
  for(const rect of redactionRects){
    const [x,y,w,h]=rect;
    const vr=viewport.convertToViewportRectangle([x,y,x+w,y+h]);
    const left=Math.min(vr[0],vr[2]), top=Math.min(vr[1],vr[3]);
    ctx.fillStyle='#000'; ctx.fillRect(left,top,Math.abs(vr[2]-vr[0]),Math.abs(vr[3]-vr[1]));
  }
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not encode rendered page.')),'image/jpeg',quality));
  const bytes=new Uint8Array(await blob.arrayBuffer());
  const width=page.view[2]-page.view[0], height=page.view[3]-page.view[1];
  canvas.width=canvas.height=1;
  await pdf.destroy();
  return {bytes,width,height};
}
async function rasterizedPdf(file, indices, scale, quality, redactionsByPage={}) {
  const lib=await loadPdfLib(), {PDFDocument}=lib;
  const pdfjs=await loadPdfJsForTools();
  const out=await PDFDocument.create();
  const sourceDoc=await PDFDocument.load(await file.arrayBuffer());
  const totalPdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),disableWorker:true}).promise;
  const count=totalPdf.numPages;
  await totalPdf.destroy();
  for(let i=0;i<count;i++){
    if(!indices.has(i) && !Object.prototype.hasOwnProperty.call(redactionsByPage,i)){
      const [copy]=await out.copyPages(sourceDoc,[i]); out.addPage(copy);
      continue;
    }
    const pageNo=i+1;
    const result=await rasterizePdfPage(pdfjs,file,pageNo,scale,quality,redactionsByPage[i]||[]);
    const image=await out.embedJpg(result.bytes);
    const page=out.addPage([result.width,result.height]);
    page.drawImage(image,{x:0,y:0,width:result.width,height:result.height});
  }
  return await out.save();
}
async function applyWizardOperations(file, selected) {
  const lib=await loadPdfLib(), {PDFDocument,StandardFonts,rgb,degrees}=lib;
  let doc=await PDFDocument.load(await file.arrayBuffer());
  const pages=doc.getPages();
  for(const step of selected){
    if(step==='dated-stamps'){
      const font=await doc.embedFont(StandardFonts.HelveticaBold);
      const label=`${toolEl('wizardStamp').value.trim()}  ${toolEl('wizardDate').value}`;
      pages.forEach(page=>page.drawText(label,{x:48,y:48,size:12,font,color:rgb(.05,.35,.18)}));
    } else if(step==='bates-numbering'){
      const font=await doc.embedFont(StandardFonts.Helvetica);
      const prefix=toolEl('wizardPrefix').value, start=Number(toolEl('wizardStart').value);
      pages.forEach((page,i)=>page.drawText(`${prefix}${String(start+i).padStart(6,'0')}`,{x:page.getWidth()-150,y:18,size:9,font,color:rgb(.1,.1,.1)}));
    } else if(step==='watermark'){
      const font=await doc.embedFont(StandardFonts.HelveticaBold);
      pages.forEach(page=>page.drawText(toolEl('wizardWatermark').value,{x:page.getWidth()*.12,y:page.getHeight()*.48,size:34,font,color:rgb(.6,.6,.6),opacity:.16,rotate:degrees(-35)}));
    } else if(step==='headers-footers'){
      const font=await doc.embedFont(StandardFonts.Helvetica);
      pages.forEach((page,i)=>page.drawText(`Page ${i+1} of ${pages.length}`,{x:36,y:18,size:9,font,color:rgb(.2,.2,.2)}));
    }
  }
  let bytes=await doc.save();
  if(selected.includes('compress-pdf')){
    const intermediate=new File([bytes],'wizard-intermediate.pdf',{type:'application/pdf'});
    bytes=await rasterizedPdf(intermediate,new Set(Array.from({length:pages.length},(_,i)=>i)),1.5,Number(toolEl('wizardQuality').value)/100);
  }
  return bytes;
}

async function runPdfTool() {
  if (!activeTool) return;
  const files = [...toolEl('toolFiles').files];
  const definition = toolDefinitions[activeTool];
  const needsFiles = activeTool !== 'create-pdf' || files.length > 0;
  if (needsFiles && !files.length && activeTool !== 'create-pdf') throw new Error('Select the source PDF file(s) first.');
  const status = toolEl('toolStatus');
  status.textContent = 'Processing…';
  toolEl('runTool').disabled = true;
  try {
    if (activeTool === 'scan-ocr') {
      if(files.length!==1) throw new Error('Choose one scanned PDF.');
      const pdfjs=await loadPdfJsForTools();
      const pdf=await pdfjs.getDocument({data:new Uint8Array(await files[0].arrayBuffer()),disableWorker:true}).promise;
      const lang=toolEl('ocrLanguage').value.trim()||'eng';
      const tesseract=window.Tesseract;
      if (!tesseract || typeof tesseract.createWorker !== 'function') {
        throw new Error('Tesseract.js did not load. Check your internet connection and refresh.');
      }
      const worker=await tesseract.createWorker(lang, 1, {
        workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js',
        corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5/tesseract-core.wasm.js',
        langPath: 'https://tessdata.projectnaptha.com/4.0.0'
      });
      const chosen=selectedPageIndices(toolEl('ocrPages').value,pdf.numPages);
      const chunks=[];
      try {
        for(const index of chosen){
          const page=await pdf.getPage(index+1), viewport=page.getViewport({scale:2});
          const canvas=document.createElement('canvas'); canvas.width=Math.ceil(viewport.width); canvas.height=Math.ceil(viewport.height);
          await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
          const result=await worker.recognize(canvas);
          chunks.push(`--- Page ${index+1} ---\n${result.data.text}`);
          canvas.width=canvas.height=1;
          status.textContent=`OCR page ${index+1} of ${chosen.length} selected pages…`;
        }
      } finally { await worker.terminate(); await pdf.destroy(); }
      const blob=new Blob([chunks.join('\n\n')],{type:'text/plain;charset=utf-8'});
      const url=URL.createObjectURL(blob), link=document.createElement('a');
      link.href=url; link.download='BMN-NEXUS-OCR.txt'; link.className='button button-primary'; link.textContent='Download OCR text';
      toolEl('toolOutput').replaceChildren(link); toolEl('toolOutputHint').textContent=`OCR completed for ${chosen.length} page(s).`;
      status.textContent='OCR completed.'; return;
    }
    if (activeTool === 'convert-pdf') {
      const mode=toolEl('toolOptions').querySelector('input[name="convertMode"]:checked')?.value||'images';
      const output=toolEl('toolOutput'); output.replaceChildren();
      const addDownload=(blob,name,label)=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.className='button button-primary';a.textContent=label;output.append(a);};
      if(['docx','xlsx','pptx'].includes(mode)){
        if(files.length!==1)throw new Error('Choose one PDF to convert.');
        const r=await window.BMN_CONVERT(mode,files[0]);addDownload(r.blob,r.name,'Download '+r.name);
        toolEl('toolOutputHint').textContent='Conversion completed.';toolEl('toolStatus').textContent='Conversion completed.';return;
      }
      if(mode==='images-pdf'){
        if(!files.length)throw new Error('Choose one or more PNG, JPG or WebP images.');
        const doc=await PDFLib.PDFDocument.create();
        for(const file of files){const bytes=await file.arrayBuffer();let img;if(/png/i.test(file.type)||/\.png$/i.test(file.name))img=await doc.embedPng(bytes);else if(/jpe?g/i.test(file.type)||/\.jpe?g$/i.test(file.name))img=await doc.embedJpg(bytes);else{const bitmap=await createImageBitmap(file),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;c.getContext('2d').drawImage(bitmap,0,0);const data=await new Promise(res=>c.toBlob(res,'image/png'));img=await doc.embedPng(await data.arrayBuffer());bitmap.close();}const page=doc.addPage([img.width,img.height]);page.drawImage(img,{x:0,y:0,width:img.width,height:img.height});}
        addDownload(new Blob([await doc.save()],{type:'application/pdf'}),'BMN-NEXUS-Images.pdf','Download combined PDF');
      } else if(mode==='text-pdf'){
        if(files.length!==1)throw new Error('Choose one .txt or .html file.');const source=await files[0].text();const clean=source.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();const doc=await PDFLib.PDFDocument.create(),font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);let page=doc.addPage(),size=11,margin=48,lineH=15,y=page.getHeight()-margin;const words=clean.split(/\s+/);let line='';for(const word of words){const test=line?line+' '+word:word;if(font.widthOfTextAtSize(test,size)>page.getWidth()-2*margin){if(y<margin+lineH){page=doc.addPage();y=page.getHeight()-margin;}page.drawText(line,{x:margin,y,size,font});y-=lineH;line=word;}else line=test;}if(line){if(y<margin+lineH){page=doc.addPage();y=page.getHeight()-margin;}page.drawText(line,{x:margin,y,size,font});}addDownload(new Blob([await doc.save()],{type:'application/pdf'}),'BMN-NEXUS-Text.pdf','Download PDF');
      } else {
        if(files.length!==1||!(/\.pdf$/i.test(files[0].name)||files[0].type==='application/pdf'))throw new Error('Choose one PDF for this conversion.');
        const pdfjs=await loadPdfJsForTools(),pdf=await pdfjs.getDocument({data:new Uint8Array(await files[0].arrayBuffer()),disableWorker:true}).promise;const count=pdf.numPages,selected=Number(toolEl('convertPage').value)||0,indices=selected===0?Array.from({length:count},(_,i)=>i+1):[selected];if(indices.some(n=>n<1||n>count))throw new Error(`Page must be between 1 and ${count}, or 0 for all.`);
        if(mode==='text'||mode==='html'||mode==='word'){
          const pages=[];for(const n of indices){const pg=await pdf.getPage(n),tc=await pg.getTextContent(),items=tc.items.map(x=>x.str).filter(Boolean);pages.push({n,text:items.join(' ')});toolEl('toolStatus').textContent=`Extracting page ${n} of ${indices.length}…`;}
          if(mode==='text'){addDownload(new Blob([pages.map(x=>`--- Page ${x.n} ---\n${x.text}`).join('\n\n')],{type:'text/plain;charset=utf-8'}),'BMN-NEXUS-Export.txt','Download TXT');}
          else {const html='<!doctype html><html><head><meta charset="utf-8"><title>BMN NEXUS PDF export</title><style>body{font:14px Arial;max-width:900px;margin:32px auto;line-height:1.5}.page{white-space:pre-wrap;border-bottom:1px solid #ccc;padding:20px 0}</style></head><body>'+pages.map(x=>`<section class="page"><h2>Page ${x.n}</h2><p>${x.text.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}</p></section>`).join('')+'</body></html>';addDownload(new Blob([html],{type:'text/html;charset=utf-8'}),mode==='word'?'BMN-NEXUS-Export.doc':'BMN-NEXUS-Export.html',mode==='word'?'Download editable Word-compatible DOC':'Download HTML');}
        } else {
          if(!window.JSZip)throw new Error('JSZip did not load; check your internet connection.');const zip=new JSZip(),format=toolEl('convertFormat').value,scale=Number(toolEl('convertScale').value);for(const n of indices){const pg=await pdf.getPage(n),vp=pg.getViewport({scale}),c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;const blob=await new Promise(res=>c.toBlob(res,format,.92));if(indices.length===1)addDownload(blob,`BMN-NEXUS-Page-${n}.${format==='image/png'?'png':'jpg'}`,'Download image');else zip.file(`page-${String(n).padStart(4,'0')}.${format==='image/png'?'png':'jpg'}`,await blob.arrayBuffer());c.width=c.height=1;toolEl('toolStatus').textContent=`Rendering page ${n} of ${indices.length}…`; }if(indices.length>1)addDownload(await zip.generateAsync({type:'blob'}),'BMN-NEXUS-Pages.zip','Download all pages ZIP');
        }
        await pdf.destroy();
      }
      toolEl('toolOutputHint').textContent='Conversion complete. Download the generated file above.';status.textContent='Conversion complete.';return;
    }
    if (activeTool === 'protect-pdf') {
      const password=toolEl('protectPassword').value;
      if (!password) throw new Error('Enter a password so the protection request can be checked.');
      throw new Error('No PDF-standard encryption engine is installed. PDF-Lib cannot encrypt PDFs or enforce permissions; no output was created. A compatible qpdf/PDF encryption backend is required.');
    }
    if (activeTool === 'compare-files') {
      if(files.length!==2) throw new Error('Choose exactly two PDFs to compare.');
      const pdfjs=await loadPdfJsForTools();
      const [left,right]=await Promise.all(files.map(file=>extractPdfPageText(pdfjs,file)));
      const max=Math.max(left.length,right.length), rows=[];
      let changed=0;
      for(let i=0;i<max;i++){
        const a=left[i]||'', b=right[i]||'';
        if(a!==b){changed++;const diff=highlightWordChanges(a,b);rows.push(`<section class="compare-result"><h3>Page ${i+1} · ${!a?'Added':!b?'Removed':'Changed'}</h3><div class="compare-columns"><div><strong>File 1</strong><p>${diff.left||'[no page]'}</p></div><div><strong>File 2</strong><p>${diff.right||'[no page]'}</p></div></div></section>`);}
      }
      toolEl('toolOutput').innerHTML=rows.length?rows.join(''):'<p>No extracted-text differences found.</p>';
      toolEl('toolOutputHint').textContent=`Compared ${left.length} and ${right.length} pages. ${changed} page(s) differ. This is a text comparison, not a pixel comparison.`;
      status.textContent='Comparison completed.';
      return;
    }
    if (activeTool === 'action-wizard') {
      if(files.length!==1) throw new Error('Choose one PDF for the Action Wizard.');
      const selected=[...toolEl('wizardSteps').selectedOptions].map(option=>option.value);
      if(!selected.length) throw new Error('Select at least one operation.');
      const bytes=await applyWizardOperations(files[0],selected);
      showToolDownload(new Blob([bytes],{type:'application/pdf'}),'BMN-NEXUS-Action-Wizard.pdf');
      status.textContent=`Completed ${selected.length} operations in order.`;
      window.BMN_NEXUS.toast('Action Wizard completed.');
      return;
    }
    const lib = await loadPdfLib();
    const { PDFDocument, StandardFonts, rgb, degrees } = lib;
    let output, filename;
    if (activeTool === 'create-pdf') {
      const doc = await PDFDocument.create();
      const text = toolEl('toolText').value.trim();
      if (text) {
        const font = await doc.embedFont(StandardFonts.Helvetica);
        let page = doc.addPage();
        const lines = text.split(/\r?\n/);
        const size = 11, leading = 16, maxWidth = page.getWidth()-96;
        let y = page.getHeight()-55;
        for (const paragraph of lines) {
          const words = paragraph.split(/\s+/); let line = '';
          for (const word of words) {
            const candidate = line ? `${line} ${word}` : word;
            if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
              if (y < 45) { page = doc.addPage(); y = page.getHeight()-55; }
              page.drawText(line,{x:48,y,size,font}); y -= leading; line = word;
            } else line = candidate;
          }
          if (line) { if (y < 45) { page = doc.addPage(); y = page.getHeight()-55; } page.drawText(line,{x:48,y,size,font}); y -= leading; }
        }
      }
      for (const file of files) {
        const bytes = await file.arrayBuffer();
        let image;
        if (/\.png$/i.test(file.name) || file.type === 'image/png') image = await doc.embedPng(bytes);
        else if (/\.jpe?g$/i.test(file.name) || file.type === 'image/jpeg') image = await doc.embedJpg(bytes);
        else throw new Error(`Unsupported create-PDF file: ${file.name}. Choose JPG or PNG images.`);
        const page=doc.addPage([image.width,image.height]);
        page.drawImage(image,{x:0,y:0,width:image.width,height:image.height});
      }
      if (!text && !files.length) throw new Error('Enter text or select at least one JPG/PNG image.');
      output=await doc.save(); filename='BMN-NEXUS-Created.pdf';
    } else if (activeTool === 'combine-files') {
      if (files.length < 2) throw new Error('Choose at least two PDF files to combine.');
      const merged=await PDFDocument.create();
      for (const file of files) {
        const src=await PDFDocument.load(await file.arrayBuffer());
        const copied=await merged.copyPages(src,src.getPageIndices());
        copied.forEach(page=>merged.addPage(page));
      }
      output=await merged.save(); filename='BMN-NEXUS-Combined.pdf';
    } else {
      const file=files[0];
      const doc=await PDFDocument.load(await file.arrayBuffer());
      const pages=doc.getPages();
      if (activeTool === 'organize-pages') {
        const operation=toolEl('pageOperation').value;
        const value=toolEl('pageRange').value.trim();
        if (operation==='rotate') {
          const angle=Number(value);
          if (![90,180,270].includes(angle)) throw new Error('Rotation must be 90, 180 or 270 degrees.');
          pages.forEach(page=>page.setRotation(degrees((page.getRotation().angle+angle)%360)));
        } else if (operation==='delete') {
          const indices=parsePageRange(value,pages.length).sort((a,b)=>b-a);
          if (indices.length===pages.length) throw new Error('You cannot delete every page.');
          indices.forEach(index=>doc.removePage(index));
        } else {
          let indices;
          if (operation==='extract') indices=parsePageRange(value,pages.length);
          else {
            const order=value.split(',').map(x=>Number(x.trim())-1);
            if (!order.length || order.some(x=>!Number.isInteger(x)||x<0||x>=pages.length) || new Set(order).size!==order.length || order.length!==pages.length) throw new Error('Reorder must list every page exactly once, e.g. 3,1,2.');
            indices=order;
          }
          const out=await PDFDocument.create();
          const copied=await out.copyPages(doc,indices);
          copied.forEach(page=>out.addPage(page));
          output=await out.save();
          filename=operation==='extract'?'BMN-NEXUS-Extracted-Pages.pdf':'BMN-NEXUS-Reordered.pdf';
        }
      } else if (activeTool === 'watermark') {
        const text=toolEl('watermarkText').value.trim();
        if (!text) throw new Error('Enter watermark text.');
        const font=await doc.embedFont(StandardFonts.HelveticaBold);
        const opacity=Number(toolEl('watermarkOpacity').value);
        pages.forEach(page=>{
          const {width,height}=page.getSize();
          page.drawText(text,{x:width*.12,y:height*.48,size:Math.min(48,width/Math.max(text.length*.62,1)),font,color:rgb(.55,.55,.55),opacity,rotate:degrees(-35)});
        });
      } else if (activeTool === 'headers-footers') {
        const header=toolEl('headerText').value.trim(), footer=toolEl('footerText').value.trim(), numbers=toolEl('addPageNumbers').checked;
        if (!header && !footer && !numbers) throw new Error('Enter header/footer text or enable page numbers.');
        const font=await doc.embedFont(StandardFonts.Helvetica);
        pages.forEach((page,index)=>{
          const {width,height}=page.getSize();
          if(header) page.drawText(header,{x:36,y:height-26,size:9,font,color:rgb(.2,.2,.2)});
          const foot=[footer,numbers?`Page ${index+1} of ${pages.length}`:''].filter(Boolean).join('  ·  ');
          if(foot) page.drawText(foot,{x:36,y:18,size:9,font,color:rgb(.2,.2,.2),maxWidth:width-72});
        });
      } else if (activeTool === 'bates-numbering') {
        const prefix=toolEl('batesPrefix').value, start=Number(toolEl('batesStart').value), digits=Number(toolEl('batesDigits').value);
        if (!Number.isInteger(start)||start<0||!Number.isInteger(digits)||digits<1||digits>12) throw new Error('Check the Bates starting number and digit count.');
        const font=await doc.embedFont(StandardFonts.Helvetica);
        const position=toolEl('batesPosition').value;
        pages.forEach((page,index)=>{
          const {width,height}=page.getSize();
          const label=`${prefix}${String(start+index).padStart(digits,'0')}`;
          const x=position.endsWith('left')?36:width-150, y=position.startsWith('top')?height-24:18;
          page.drawText(label,{x,y,size:9,font,color:rgb(.15,.15,.15)});
        });
      } else if (activeTool === 'comment') {
        const text=toolEl('commentText').value.trim(); if(!text) throw new Error('Enter comment text.');
        const indices=selectedPageIndices(toolEl('commentPages').value,pages.length), font=await doc.embedFont(StandardFonts.Helvetica);
        indices.forEach(i=>{const page=pages[i];page.drawRectangle({x:Number(toolEl('commentX').value)-5,y:Number(toolEl('commentY').value)-5,width:Math.min(page.getWidth()-30,260),height:42,color:rgb(1,.96,.72),borderColor:rgb(.65,.52,.1),borderWidth:1});page.drawText(text.slice(0,180),{x:Number(toolEl('commentX').value),y:Number(toolEl('commentY').value)+8,size:10,font,color:rgb(.12,.12,.12),maxWidth:230,lineHeight:12});});
      } else if (activeTool === 'dated-stamps') {
        const label=`${toolEl('stampType').value} · ${toolEl('stampDate').value}`;
        const indices=selectedPageIndices(toolEl('stampPages').value,pages.length);
        const font=await doc.embedFont(StandardFonts.HelveticaBold);
        indices.forEach(i=>pages[i].drawText(label,{x:Number(toolEl('stampX').value),y:Number(toolEl('stampY').value),size:12,font,color:rgb(.05,.35,.18),borderWidth:1}));
      } else if (activeTool === 'fill-sign' || activeTool === 'edit-pdf') {
        const indices=selectedPageIndices(toolEl('fillPage').value,pages.length);
        const text=toolEl('fillText').value.trim(), signer=toolEl('signatureText').value.trim();
        const imageFile=toolEl('signatureImage').files[0];
        const pad=toolEl('signaturePad'), hasDrawn=pad?.dataset.hasInk==='true';
        if(!text&&!signer&&!imageFile&&!hasDrawn) throw new Error('Enter text, type a signature, draw one, or upload a signature image.');
        const font=await doc.embedFont(StandardFonts.Helvetica);
        for(const i of indices){
          const page=pages[i], x=Number(toolEl('fillX').value), y=Number(toolEl('fillY').value), size=Number(toolEl('fillSize').value);
          if(text) page.drawText(text,{x,y,size,font,color:rgb(.05,.12,.28)});
          if(signer) page.drawText(signer,{x,y:y+size+8,size:size+2,font,color:rgb(.05,.12,.28),opacity:1});
          if(imageFile||hasDrawn){
            let image;
            if(imageFile){const bytes=await imageFile.arrayBuffer();image=imageFile.type==='image/png'?await doc.embedPng(bytes):await doc.embedJpg(bytes);}
            else {const response=await fetch(pad.toDataURL('image/png'));image=await doc.embedPng(await response.arrayBuffer());}
            const scale=Math.min(180/image.width,55/image.height,1);
            page.drawImage(image,{x,y:y+size+12,width:image.width*scale,height:image.height*scale});
          }
        }
      } else if (activeTool === 'compress-pdf') {
        const selected=new Set(Array.from({length:pages.length},(_,i)=>i));
        const bytes=await rasterizedPdf(file,selected,Number(toolEl('compressScale').value),Number(toolEl('compressQuality').value)/100);
        output=bytes; filename='BMN-NEXUS-Compressed.pdf';
      } else if (activeTool === 'redact') {
        const indices=selectedPageIndices(toolEl('redactPages').value,pages.length);
        const rects=toolEl('redactBoxes').value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
          const values=line.split(',').map(Number);
          if(values.length!==4||values.some(v=>!Number.isFinite(v))||values[2]<=0||values[3]<=0||values[0]<0||values[1]<0) throw new Error(`Invalid redaction rectangle: ${line}`);
          return values;
        });
        if(!rects.length) throw new Error('Enter at least one rectangle as x,y,width,height in PDF points.');
        const byPage={}; indices.forEach(i=>byPage[i]=rects);
        const bytes=await rasterizedPdf(file,new Set(indices),2,0.92,byPage);
        output=bytes; filename='BMN-NEXUS-Redacted-Flattened.pdf';
      }
      if (!output) { output=await doc.save(); filename=`BMN-NEXUS-${activeTool}.pdf`; }
    }
    showToolDownload(new Blob([output],{type:'application/pdf'}),filename);
    status.textContent='Completed. Review the output and download or save it.';
    window.BMN_NEXUS.toast(`${definition.title} completed.`);
  } catch (error) {
    status.textContent=`Could not complete: ${error.message}`;
    throw error;
  } finally {
    toolEl('runTool').disabled=false;
  }
}
function bindToolWorkspace() {
  document.querySelectorAll('[data-tool]').forEach(button=>{
    button.addEventListener('click',()=>openTool(button.dataset.tool));
  });
  toolEl('toolBack').addEventListener('click',()=>window.BMN_NEXUS.navigate('all-tools'));
  toolEl('runTool').addEventListener('click',()=>runPdfTool().catch(error=>window.BMN_NEXUS.toast(error.message||'PDF operation failed.','error')));
  toolEl('clearTool').addEventListener('click',()=>{
    toolEl('toolFiles').value=''; toolEl('toolOutput').replaceChildren();
    toolEl('toolStatus').textContent='Ready.'; toolEl('toolOutputHint').textContent='Your processed document will appear here.';
  });
}
window.BMN_NEXUS_TOOLS = { open: openTool };

bindToolWorkspace();
