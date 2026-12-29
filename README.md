# Lejwe La Thuso Foundation Website

## Project overview
A responsive, accessible website with separate page-style views for Lejwe La Thuso Foundation, based on the supplied 2026 organisational profile, official logo and three supplied MP4 videos.

## Run locally
1. Extract the complete ZIP folder.
2. Keep `index.html`, `robots.txt`, `sitemap.xml`, and the `assets/` and `documentation/` folders together.
3. Open `index.html` in a modern browser. For best results, use a local web server (for example, VS Code Live Server) so local assets and browser media handling behave consistently.

## Main website sections
- Home and featured 1:57 video
- Page-style navigation: each selected section is shown on its own, with browser back/forward support
- Partner logos for Cashbuild, Nebula Group and Trevor Noah Foundation; For Good remains text-only until its logo is supplied
- Animated ambient background with subtle drifting colour fields and moving texture
- 2026 impact figures
- About, vision, mission, founder and core values
- Four programme areas with category filtering
- Beneficiaries and stakeholder ecosystem
- Partners and CSI
- Donation enquiry and volunteer interest forms
- Separate community videos
- Contact details and embedded Dobsonville map

## Video audio behaviour
Modern browsers block automatic playback with sound. The homepage video therefore attempts muted autoplay and provides a prominent **Play with sound** control. Visitors must click this control to enable sound. The two additional videos are not autoplayed and have native controls with sound enabled by default.

## Forms and privacy
The forms validate user-entered details and prepare an email using the visitor's email application. They do not submit to a server, store information, issue Section 18A certificates or process payments. A production deployment that needs automatic email delivery or payments must connect a secure backend/payment provider and publish an appropriate privacy notice and retention process.

## Map
The map is an embedded Google Maps search for the supplied physical address, with a separate link to open Google Maps directions. The map requires an internet connection and may be restricted by browser/network settings.

## SEO deployment checklist
- Replace `YOUR-DOMAIN-HERE` in the canonical link in `index.html`, `robots.txt` and `sitemap.xml`.
- Confirm the final public domain and HTTPS certificate.
- Upload `robots.txt` and `sitemap.xml` to the website root.
- Submit the sitemap to Google Search Console and Bing Webmaster Tools.
- Confirm social sharing preview image and metadata after deployment.

## Assets
The `assets/` directory contains the supplied logo, three videos, video poster images and 2026 organisational profile PDF. Do not rename or separate these assets from the website unless the paths in `index.html` are updated.


## Social Page and administration

The Videos page has been renamed **Social Page**. The Social Page retains the two supplied community videos and includes a Firebase-backed feed for new image/video posts, captions and visitor likes. The footer includes an Administration entry for authorised staff.

**Firebase connection is required before shared posting and likes are live.** Configure `firebase-config.js`, Firebase Authentication, Firestore and Storage, and apply the security rules in `firestore.rules` and `storage.rules`. Follow `FIREBASE-SETUP.md` to create an administrator account with the server-side `admin` custom claim. Never store administrator passwords or service-account credentials in this website folder.


## Master Admin and Social Page
The homepage has a discreet soccer-ball administration entry point. Configure Firebase, deploy the `functions/` folder and provision the first Master Admin as described in `FIREBASE-SETUP.md`. The Master Admin can create accounts, assign permissions, suspend/reactivate users and monitor recent sign-ins.

### Website themes and Master Admin entry
Choose from six green colour palettes using the Website theme selector in the top bar. The selection is remembered in the current browser. The discreet soccer-ball Master Admin sign-in button is placed at the bottom of the homepage footer and does not float over page content. Configure `masterAdminEmail` in `firebase-config.js` to map the `lejwe-lathuso` username to the provisioned Firebase Authentication account. Never place passwords in source files.

## Administration and content updates
The administration area includes Social Page photo/video publishing, homepage content controls, theme controls, user/permission management, and a Site-wide Details workspace for the organisation name, telephone, cellphone, email, physical address, registration details, history and dates. The homepage featured video was intentionally left unchanged; administrators can use the homepage video upload control when they are ready to replace it.

**Production publishing requirement:** `firebase-config.js` in this package still contains placeholder Firebase values. Until the Foundation's Firebase project configuration is supplied and the Firebase security rules/functions are deployed, preview content changes and preview accounts are not shared across devices. Do not treat the local preview login as production authentication.

## Website theme collection

The administration theme studio includes eight distinct designs: Sage Garden and Canopy Contrast (the retained favourites), plus Golden Glow, Sunset Bloom, Azure Serenity, Orchid Radiance, Terracotta Bloom and Modern Earth. The theme selection updates the full site palette and selected visual treatments. The Golden Glow theme uses a warm ivory, rich gold and deep brown palette.


## Website themes
The visual theme studio includes ten options: Sage Garden, Canopy Contrast, Golden Glow, Vivid Spectrum, Clear Horizon, Forest Sanctuary, Digital Bloom, Rosewater Charm, Coastal Calm and Midnight Luxe. The Master Admin theme selector applies the palette locally in preview mode or publishes the selected theme through the configured Firebase site setting.

### Administration navigation
The Administration Control Centre now separates the seven public website pages from utility tools. Choose a page in the Website Pages row to open the matching editing workspace; Social Page, Users & Access, Website Themes and Function Directory are in Administration Tools. Contact details include email and can be removed from the public contact panel by using the corresponding remove control and saving.


## Page content management

The Administration Control Centre includes page-specific content editors for About, Programmes, Impact and Contact. Programme and impact items support add, edit, hide/show, delete and ordering. About supports editing the introduction, vision, mission, additional points, founder details and core values. Partners supports name, description, logo replacement, hide/show, delete and ordering. Social Page posts support caption editing, media replacement, hide/show and deletion. Contact details include email, telephone, cellphone, fax, address, registration information and the map destination.

**Deployment note:** The current supplied Firebase configuration is still placeholder configuration. In that state, content and media management runs in local browser preview storage (localStorage and IndexedDB) and is not synchronised across visitors or devices. Configure the Foundation Firebase project and deploy shared Firestore/Storage content services and security rules before treating edits as production-wide publishing.
