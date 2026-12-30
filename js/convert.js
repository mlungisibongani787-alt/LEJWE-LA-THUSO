/* PDF to Word / Excel / PowerPoint */
window.BMN_CONVERT = async function (mode, file) {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), disableWorker: true }).promise;
  const name = file.name.replace(/\.pdf$/i, '');
  const esc = s => s.replace(/[\x00-\x08\x0b-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (mode === 'pptx') {
    if (!window.PptxGenJS) throw new Error('PowerPoint library did not load. Check your internet connection.');
    const deck = new PptxGenJS();
    const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
    const W = first.width / 72, H = first.height / 72;
    deck.defineLayout({ name: 'PDF', width: W, height: H }); deck.layout = 'PDF';
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), vp = page.getViewport({ scale: 2 }), c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      const fit = Math.min(W / vp.width, H / vp.height), w = vp.width * fit, h = vp.height * fit;
      deck.addSlide().addImage({ data: c.toDataURL('image/jpeg', 0.9), x: (W - w) / 2, y: (H - h) / 2, w, h });
    }
    return { blob: await deck.write({ outputType: 'blob' }), name: name + '.pptx' };
  }
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const items = (await (await pdf.getPage(n)).getTextContent()).items.filter(i => i.str.trim());
    items.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]);
    const rows = [];
    for (const i of items) {
      const y = i.transform[5], last = rows[rows.length - 1];
      if (last && Math.abs(last.y - y) < 4) last.items.push(i); else rows.push({ y, items: [i] });
    }
    pages.push(rows.map(r => {
      const cells = []; let end = null;
      for (const i of r.items.sort((a, b) => a.transform[4] - b.transform[4])) {
        const x = i.transform[4];
        if (end !== null && x - end < 12) cells[cells.length - 1] += (x - end > 1 ? ' ' : '') + i.str; else cells.push(i.str);
        end = x + i.width;
      }
      return cells;
    }));
  }
  if (!pages.some(p => p.length)) throw new Error('No text found. This looks like a scanned PDF, so run Scan & OCR instead.');
  const zip = new JSZip(), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const rels = list => `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([t, p], i) => `<Relationship Id="rId${i + 1}" Type="${R}/${t}" Target="${p}"/>`).join('')}</Relationships>`;
  const types = over => `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${over.map(([p, t]) => `<Override PartName="/${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`).join('')}</Types>`;
  if (mode === 'docx') {
    const body = pages.map(rows => rows.map(c => `<w:p><w:r><w:t xml:space="preserve">${esc(c.join('    '))}</w:t></w:r></w:p>`).join('')).join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    zip.file('[Content_Types].xml', types([['word/document.xml', 'wordprocessingml.document.main']]));
    zip.file('_rels/.rels', rels([['officeDocument', 'word/document.xml']]));
    zip.file('word/document.xml', `${X}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`);
  } else {
    const sheets = pages.map((_, i) => `xl/worksheets/sheet${i + 1}.xml`), S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    zip.file('[Content_Types].xml', types([['xl/workbook.xml', 'spreadsheetml.sheet.main'], ...sheets.map(p => [p, 'spreadsheetml.worksheet'])]));
    zip.file('_rels/.rels', rels([['officeDocument', 'xl/workbook.xml']]));
    zip.file('xl/workbook.xml', `${X}<workbook xmlns="${S}" xmlns:r="${R}"><sheets>${pages.map((_, i) => `<sheet name="Page ${i + 1}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', rels(sheets.map(p => ['worksheet', p.slice(3)])));
    pages.forEach((rows, i) => zip.file(sheets[i], `${X}<worksheet xmlns="${S}"><sheetData>${rows.map(c => `<row>${c.map(v => `<c t="inlineStr"><is><t>${esc(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`));
  }
  return { blob: await zip.generateAsync({ type: 'blob' }), name: `${name}.${mode}` };
};
