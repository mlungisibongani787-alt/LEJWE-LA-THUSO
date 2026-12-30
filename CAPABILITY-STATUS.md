# BMN NEXUS capability status — updated tool workspace

## Browser tools implemented in this update
- **Fill & Sign:** add typed text, a typed signer name, a hand-drawn signature from the signature pad, or an uploaded PNG/JPEG signature image to selected PDF pages. Visible signature marks are not certificate-based signatures.
- **Dated stamps:** apply APPROVED, SIGNED, RECEIVED, REVIEWED, CONFIDENTIAL or REJECTED with a date to selected pages or all pages.
- **Bates numbering:** add sequential Bates identifiers to every page with configurable prefix, start and corner position.
- **Compress PDF:** render pages through PDF.js and rebuild them as JPEG-backed PDF pages using selectable quality and scale. This can reduce image-heavy/scanned files; it may increase small/vector PDFs and removes selectable text.
- **Redact:** rasterize selected pages and burn black rectangles into the rendered page before rebuilding the PDF. The affected pages no longer contain their original text/vector objects. Specify rectangles in PDF points as x,y,width,height from the bottom-left. Inspect the exported PDF carefully. This workflow is not a third-party certified redaction validation.
- **Compare files:** extract text from exactly two PDFs and show changed pages in a side-by-side, word-highlighted report. It is not pixel-level visual comparison.
- **Action Wizard:** run selected date stamp, Bates, watermark, header/footer and compression operations sequentially.
- **Scan & OCR:** run Tesseract.js OCR on selected pages and export recognized text as TXT. It does not rebuild a searchable PDF.
- **Convert PDF:** export extracted text or render a selected page as PNG.
- **Comment:** add a visible comment box to selected pages.
- **Edit PDF:** the browser implementation adds text/signature overlays; it does not reconstruct arbitrary existing text or match embedded fonts.
- Existing Create PDF, Combine files, Organize pages, Watermark and Headers & footers remain available.

## Protect PDF — important limitation
The Protect PDF control is enabled and explains the exact limitation. PDF-Lib 1.17.1 does not provide PDF-standard password encryption or permission enforcement. Web Crypto encrypts bytes but does not produce a standards-compliant password-protected PDF. This build refuses to create a falsely-labelled unencrypted “protected” PDF. A compatible encryption engine such as qpdf or a vetted PDF security backend is required for real password protection.

## Server-backed functions
Request e-signatures and AI Assistant remain marked **Service required** because safe delivery, identity/consent, tamper-evident audit, notifications, model access and access control require a backend/service. They are not labelled as browser tools.

## Privacy and dependency behaviour
PDF bytes are processed locally by the browser for the implemented client-side operations. PDF.js, PDF-Lib and Tesseract.js are loaded from jsDelivr; OCR language data is fetched by Tesseract on first use. The project therefore needs internet access unless these libraries and worker/language assets are self-hosted. No PDF is intentionally uploaded to a BMN NEXUS server.

## Verification boundary
JavaScript syntax, local asset references, duplicate IDs, tool-route registrations and Batch Signing file hash were checked. Real browser execution, PDF output inspection in Acrobat/PDFium, cross-browser testing, security audit and large-file stress testing were not performed in this environment. Do not treat static checks as proof of complete production certification.
