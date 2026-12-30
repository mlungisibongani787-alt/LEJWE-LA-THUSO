BMN NEXUS — LOCAL PDF WORKSPACE
================================

This package builds on the supplied Phase 1 project and includes a confirmed PDF-upload code defect fix. It retains the HTML5,
CSS3 and Vanilla JavaScript architecture. It does not replace the original
Batch Signing workflow.

STARTING
--------
1. Extract the complete ZIP.
2. On Windows, double-click Start-BMN-NEXUS.bat. It starts a local server and
   opens http://localhost:8000. Keep the black server window open while using
   the application.
3. Alternatively, open a terminal in this folder and run:
   `python -m http.server 8000`
   Then visit http://localhost:8000.
4. Do not double-click index.html (file://). This app uses JavaScript modules;
   browsers can block module loading from file:// origins. The launcher avoids
   that issue.
5. PDF.js and pdf-lib are loaded from jsDelivr when needed. Internet access is
   required unless you host the pinned libraries locally and update the URLs.

IMPLEMENTED IN THIS BUILD
-------------------------
- Local PDF library using IndexedDB with session-memory fallback.
- Open PDF, drag-and-drop, recent files, starred files and local reopen.
- PDF viewing, page navigation, thumbnails, zoom, fit-width, view rotation,
  printing, original download and text search.
- Combine multiple PDFs in selected order.
- Create PDF from text and JPG/PNG images.
- Organize pages: extract page ranges, delete page ranges, rotate all pages,
  and reorder all pages.
- Add text watermarks.
- Add headers, footers and page numbers.
- Add sequential Bates identifiers.
- Download processed PDFs or save them into the local workspace.
- Hash routing, browser Back/Forward, refresh restoration, active navigation,
  unsaved-change guard API and double-click suppression.
- Original Batch Signing HTML retained byte-for-byte.

IMPORTANT LIMITATIONS
--------------------
This is a substantial functional build, but it is NOT yet an Adobe Acrobat Pro
replacement and must not be described as a complete implementation of every
requested capability. The following specialist features are not implemented
in this build: arbitrary in-place editing of existing PDF text, OCR, PDF to
Word/Excel/PowerPoint conversion, true secure redaction, PDF password
encryption/permissions, certificate-based PAdES signatures, remote e-signature
delivery, cloud accounts/sharing, collaboration/version history, full form
authoring, PDF/A validation/conversion, accessibility tagging, advanced
compression, document comparison and AI document Q&A. These require additional
engines, a secure backend, external services, or specialist validation.

LOCAL PRIVACY
-------------
PDF files selected for these operations are processed in the browser. They
are not uploaded by this app. The PDF.js and pdf-lib JavaScript libraries are
fetched from jsDelivr; only the library code is fetched, not the user's PDF.
Saved documents are stored in this browser's IndexedDB and may be removed by
browser data-clearing. Do not use a shared/public computer for confidential
documents. No cloud account, remote sharing or server-side access control is
provided by this build.

BATCH SIGNING PRESERVATION
--------------------------
The original standalone file remains at:
tools/batch-signing/batch-signing.html
Its SHA-256 is:
7e7343dceed8c031cf999ef59d6ea189f474ac5726473cbc8e1a3d912c2b9c16

TESTING
-------
See TEST-REPORT.txt for the exact checks performed and limitations.


See CAPABILITY-STATUS.md for the exact implemented scope and the specialist features that are not yet provided. The build is not represented as a full Adobe Acrobat Pro replacement.


UPDATED CLIENT-SIDE TOOL WORKSPACE
----------------------------------
The current tool module includes Fill & Sign (typed/drawn/uploaded signature
marks), dated stamps, Bates numbering, raster-based compression, flattened
page redaction, text comparison, Action Wizard sequencing, OCR text export,
PDF text/PNG export, comment boxes and text/signature overlays. See
CAPABILITY-STATUS.md for exact scope and safety limitations.

Protect PDF is intentionally not advertised as working encryption: PDF-Lib
does not implement PDF-standard password encryption. The tool explains this
and refuses to output an unencrypted file under a protected label. Remote
e-signature requests and AI Assistant require a backend/service and remain
labelled Service required.


STANDALONE / STATIC HOSTING
---------------------------
BMN NEXUS is now loaded with classic browser scripts (no ES modules).
You can double-click BMN-NEXUS/index.html, or upload the complete BMN-NEXUS
folder to GitHub Pages or Netlify. No Python server is required for the
application entry point.

The external PDF.js, pdf-lib, SortableJS, JSZip and Tesseract.js libraries
are loaded from public CDNs. Therefore the PC must still have internet access
for these libraries and OCR language assets to load. Classic script tags do
not use the ES-module CORS restrictions that blocked file:// imports.
PDF.js worker mode is disabled to avoid cross-origin worker loading on file://.

Some browsers limit IndexedDB/storage on file:// pages. In that case, the
application falls back to in-memory session storage; saved files may not
persist after the browser is closed. For reliable persistence and sharing,
deploy the folder to GitHub Pages or Netlify (static hosting).

PHASE 1 / VISUAL EDITOR UPDATE
- Edit PDF now uses the visual editor canvas and overlay. Choose a PDF, select a tool, and click or drag on the page.
- Select objects to move them or use the lower-right handle to resize. Text appearance controls update the selected text object.
- Use the page selector to switch pages; edits remain stored per page until the editor is reset.
- Save PDF downloads a separate edited copy. The original file is not overwritten.
- The visual editor and PDF processing libraries are loaded from pinned CDN versions. Internet access is required to load PDF.js, pdf-lib, SortableJS, JSZip and Tesseract.js. OCR language data is also downloaded when OCR is run.
- The Batch Signing source file is preserved unchanged in this delivery.
