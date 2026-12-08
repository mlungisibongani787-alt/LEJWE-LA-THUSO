# Testing and Quality Assurance

## Automated checks performed for this delivery
- Confirmed the website HTML file was written and is non-empty.
- Confirmed every local image, video and PDF path referenced by the page exists in the `assets/` folder.
- Confirmed the three supplied MP4 files are readable by FFprobe and contain video and audio streams.
- Confirmed the featured homepage video is the first uploaded MP4; videos two and three are assigned to the separate Stories section.
- Extracted the inline JavaScript for a JavaScript syntax check.
- Checked the HTML for the required SEO metadata, JSON-LD, map iframe, contact details, responsive breakpoints, form IDs and accessibility skip link.
- Confirmed `robots.txt`, `sitemap.xml`, README, project scope, changelog, testing and references files are included.

## Media files
- Featured video: 117.31 seconds; portrait source, displayed in a wide player using contain-fit and a blurred background.
- Community video two: 87.20 seconds.
- Community video three: 56.45 seconds.
- Each supplied MP4 includes an audio stream. Browser playback with sound still requires a user action where autoplay policy blocks audible autoplay.

## Manual checks recommended before publishing
1. Open the extracted site using VS Code Live Server or another local web server.
2. Test at 375px, 768px and 1440px viewport widths.
3. Click every navigation link and programme filter.
4. Click **Play with sound** on the homepage video; test pause, seek, volume and fullscreen.
5. Play videos two and three from the Stories section and confirm sound.
6. Confirm the map loads with an internet connection and open the Google Maps directions link.
7. Test invalid and valid email addresses and South African mobile/landline phone formats in all forms.
8. Test custom donation amount and the conditional Section 18A tax reference field.
9. Test the 2026 PDF link and all phone/email links.
10. Replace `YOUR-DOMAIN-HERE`, deploy over HTTPS, then verify the live canonical URL, robots.txt and sitemap.xml.

## Known external dependencies and limitations
- Google Maps requires an internet connection and may be affected by browser/network restrictions.
- Email forms use `mailto:` and rely on the visitor having an email application configured. They are not server-backed.
- No online payment processor is connected.
- Search engine indexing and sitemap acceptance can only be verified after deployment on the real domain.
- Product information testing is not applicable; this is an NPO foundation website, not a product catalogue.

## Status
Local file and asset checks are included in this delivery. Cross-browser playback, live map availability, real-device responsive testing and production SEO crawling must be completed on the final hosting environment.


## 2026-12-08 refinement checks
- JavaScript syntax check: PASS.
- HTML parser check: no duplicate IDs.
- Local asset path check: PASS; all referenced local files exist.
- Page-view groups added for Home, About, Programmes, Impact, Partners, Videos, Contact and Donate.
- CSS rule added to hide all non-selected main sections.
- Reduced-motion CSS added.
- Automated browser rendering could not be completed in this environment because Chromium navigation was blocked by the execution environment (`ERR_BLOCKED_BY_ADMINISTRATOR`). Complete the manual browser checks above on the target computer before launch.


## 2026-12-08 botanical theme checks
- JavaScript syntax: PASS.
- Duplicate HTML IDs: none.
- Local asset references: all present.
- Custom sound overlay: removed; native video controls retained.
- Featured video card animation: disabled.
- Decorative botanical SVG branch markup and leaf sway CSS: included for each main content section and footer.
- A full browser render could not be verified in this environment because local HTTP/file navigation was blocked by the browser execution sandbox. Verify on the target computer using Live Server.


## 2026-12-08 partner and identity update checks
- JavaScript syntax check: PASS.
- Primary navigation CTA text is “Donate” only.
- Header foundation name uses increased font size and weight.
- All three supplied partner logos are present in `assets/` and referenced from the Partners page.
- For Good remains a text-only card because no logo was provided.
- Local image path and duplicate-ID checks are included in the delivery validation.
