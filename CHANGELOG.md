## 2026-12-24 — Editable impact figures and partner administration
- Rebuilt the three headline impact figures as distinct, rounded blocks in a continuous right-to-left loop; each number also enters with a subtle vertical rise. The motion pauses on hover/focus and respects reduced-motion preferences.
- Added administration fields for all three impact values and their descriptions. Saved values update both the visible blocks and the repeated loop cards.
- Removed partner placeholder cards and all public-facing “to be confirmed” editorial notes. Existing Nebula Group and Cashbuild cards remain.
- Added a partner logo and name uploader in the local-preview administration workspace, with public display and delete controls.
- Kept the existing homepage featured video unchanged.
- Reminder: local-preview content and uploaded partner logos are stored in that browser only until the Foundation Firebase project and shared content/storage service are configured.

# Changelog

## 2026-12-15 — Master Admin Control Centre and expanded green design themes
- Added a Master Admin control-centre directory that lists the built-in administration functions and indicates whether the signed-in account has access.
- Improved the managed account directory to show each account's role, status and assigned permissions beside its edit-access action.
- Added an administration-only global theme selector to publish the selected design to all visitors through the shared Firestore theme setting.
- Expanded the theme library from six to twelve green-based designs.
- Added six visual systems that change typography, heading hierarchy, navigation treatment, section spacing, card shapes and content grouping as well as colour: Botanical Editorial, Canopy Contrast, Eco Luxe, Heritage Green, Meadow Mosaic and Forest Night.
- Updated the Firestore theme allowlist and Firebase setup guide for all twelve themes.


## 2026-12-08 — Professional redesign
- Reworked the visual design into a documentary/editorial layout with stronger hierarchy, whitespace and a consistent green, blue, leaf and warm-gold palette.
- Embedded the supplied official logo directly in the HTML to avoid a broken header logo.
- Reframed the portrait homepage video within a wide 16:9 player with a blurred backdrop.
- Added a prominent Play with sound control, respecting browser autoplay restrictions.
- Kept videos two and three in a separate Stories section with native controls.
- Rebuilt the Dobsonville contact/map section with a large embedded map and direct Google Maps directions link.
- Added responsive navigation, programme filters, animated impact figures, donation enquiry and volunteer/contact validation.
- Added SEO metadata, Open Graph metadata, NGO structured data, robots.txt and sitemap.xml.
- Added README, project scope, testing documentation and references.


## 2026-12-08 — Visual and navigation refinement
- Increased header and homepage vertical space to create a taller, more immersive first screen.
- Refined the hero typography and two-column balance for wide desktop screens.
- Added slowly drifting green/blue ambient light, a subtle animated dot texture and gentle featured-video float.
- Added page-style navigation so Home, About, Programmes, Impact, Partners, Videos, Contact and Donate each display only their selected view.
- Added active navigation state, browser history/back-forward support and page-specific document titles.
- Added reduced-motion support for visitors who prefer less animation.


## 2026-12-08 — Botanical theme refinement
- Applied the supplied warm ivory, forest-green and leaf-green botanical reference style throughout all page views.
- Added decorative SVG leaf branches with gentle independent sway animations on every content page and footer.
- Removed the separate “Play with sound” overlay. The featured video now uses native browser controls; visitors can enable sound with the player volume control.
- Removed all movement/float animation from the featured video frame.
- Added natural green variations to animated leaves and kept them behind page content.


## 2026-12-08 — Partner identity and botanical polish
- Increased the header organisation name to a larger, heavier typographic treatment.
- Simplified the primary navigation call-to-action to the single word “Donate”.
- Added the supplied Cashbuild, Nebula Group and Trevor Noah Foundation logos to the Partners page.
- Cropped and cleaned the supplied partner logo images for consistent display on the warm ivory cards.
- Kept For Good as a clean text-only partner card because no logo was supplied.
- Refined the animated leaf illustrations with more organic silhouettes, layered natural greens, midribs and fine veins.


## 2026-12-08 — Fuller botanical leaf decoration
- Restored the fuller leafy-branch look shown in the user's reference images.
- Increased the size and visibility of the original branches.
- Added two additional side sprigs to each page view, creating a richer botanical frame without placing decoration over the main content.
- Adjusted the smaller-screen sizing and opacity to keep the layout balanced.


## 2026-12-08 — Leaf artwork matched to supplied reference version
- Matched the botanical leaf colours, simple filled leaf shapes, stems and central veins to the user's attached website ZIP.
- Removed the newer gradient and fine-vein treatment from the decorative leaves.
- Preserved the current website content, page navigation, partner logos, header, donation button, video, map, layout, branch positions, branch quantity and gentle animation.


## 2026-12-08 — Homepage botanical spacing fix
- Prevented the four decorative branch instances from stacking on the homepage by hiding the two extra mid-side branches in the hero only.
- Repositioned and resized the remaining left and right hero branches to sit along the outer edges, away from the headline, featured video and calls to action.
- Added tablet and mobile-specific offsets and reduced opacity to keep the homepage uncluttered.
- Kept the fuller four-branch decoration on all other pages unchanged.


## 2026-12-11 — Social Page and administration update
- Removed the partner verification instruction and the extra community-video guidance sentence from the public website.
- Refined the green palette to a muted sage and forest-green scheme with warm neutral accents.
- Renamed the Videos navigation/page to Social Page.
- Added a Firebase-ready administrator sign-in, image/video upload, captions, publish/draft controls and post management.
- Added a public social feed with visitor likes and Firebase security/setup documentation.
- Retained the existing homepage feature video and the two existing community videos.
- Shared administration and visitor publishing require the foundation's Firebase project configuration and administrator custom claim.

## Master Admin and user access update
- Added the supplied soccer-ball image as a discreet fixed Master Admin launcher on the homepage.
- Removed the public footer administration link; the secure sign-in is reached through the soccer ball.
- Added Master Admin user creation, permissions, account suspension/reactivation and active-user monitoring UI.
- Added callable Firebase Cloud Functions for secure account provisioning and access updates.
- Added Firestore presence and managed-user rules; tightened post publishing/deletion permissions.
- Refined the green palette towards a cleaner Sage-inspired green.
- Kept the Social Page name and the original community video stories.


## 14 December 2026 – Admin placement and theme update
- Moved the discreet soccer-ball Master Admin entry point into the bottom of the homepage footer so it no longer floats over or obscures page content.
- Removed the ball image background and added transparent padding so the ball displays cleanly.
- Added six selectable green colour themes: Sage Garden, Emerald Grove, Olive & Cream, Mint & Forest, Moss & Sand, and Jade & Ivory. The chosen theme is remembered in the browser.
- Added the `lejwe-lathuso` Master Admin username alias, mapped to the Firebase Authentication email configured in `firebase-config.js`. No password is stored in client-side files.


## 2026-12-15 – Master Admin sign-in and shared themes
- Improved Master Admin sign-in validation so accounts with either the `admin` or `masterAdmin` custom claim can pass the login gate.
- Added actionable sign-in errors for missing Firebase configuration, invalid credentials, and disabled Email/Password provider.
- Added Firestore-backed global theme synchronization at `siteSettings/theme`; all visitors receive the Master Admin's selected theme in real time.
- Restricted website-wide theme writes to the Master Admin through Firestore security rules.
- Documented the required Firebase account mapping and deployment steps.


## 17 December 2026 – Social preview, homepage video uploads and six new colour themes

- Rebuilt the Social Page editor preview to use the same 4:3 media frame, crop/fit, object position, rotation and caption treatment as the visitor-facing feed.
- Preview now refreshes live when the administrator changes the caption, fit, alignment or rotation, including while editing an existing story.
- Made the homepage featured-video upload more explicit and added a multi-file additional homepage video upload area with previews and local preview storage.
- Added six contrasting non-green visual themes: Ocean Blue, Terracotta & Clay, Lavender & Plum, Coastal Sand, Midnight Navy, and Rose & Charcoal.
- Expanded the theme selector and local preview theme registry from 12 to 18 themes. All new themes include distinct layout and typography treatments as well as colour palettes.
- Local preview data remains browser-specific. Shared media publishing and cross-device theme synchronisation still require Firebase configuration and deployment.

## 2026-12-24 — Foundation content and administration update
- Repositioned the homepage introduction around community development, youth empowerment and practical skills development.
- Reordered programme cards: Community Development, Youth Empowerment & Skills Development, ECD, then Feeding & Nutrition.
- Added digital skills programme figures from the supplied ICT presentation (62 graduates, 20 currently training, 114 awaiting placement; 10 laptops noted separately).
- Removed the Trevor Noah Foundation partner listing and its logo asset; placed Nebula first and added Healing Africa Foundation and Bolo World Logistics, with further partner relationships marked for confirmation.
- Removed the old organisational profile PDF from the public-facing site and replaced its card with an organisational history placeholder pending Angeline's verified history.
- Added an administration workspace for organisation/contact details, registration details, history and date fields. Existing Social Page upload tools remain available for photographs and videos.
- Preserved the existing homepage featured video and source asset unchanged.
- Note: the supplied Firebase configuration still contains placeholder credentials. Shared, cross-device publishing and secure production administration require the Foundation's Firebase project credentials and deployment of the corresponding Firebase rules/functions. Local preview edits are browser-local until that setup is completed.

## Theme studio refresh
- Retained Sage Garden and Canopy Contrast as the two original preferred themes.
- Replaced the remaining theme choices with six more visually distinct designs: Golden Glow, Sunset Bloom, Azure Serenity, Orchid Radiance, Terracotta Bloom and Modern Earth.
- Updated the local administration preview and Firebase-backed theme allow-list to use the same eight theme options.
- Added a warm gold-and-ivory theme with deep brown accents.


## 24 December 2026 — Expanded visual theme collection
- Retained Sage Garden, Canopy Contrast and Golden Glow.
- Replaced the remaining theme choices with Vivid Spectrum, Clear Horizon, Forest Sanctuary, Digital Bloom, Rosewater Charm, Coastal Calm and Midnight Luxe.
- Updated both local-preview and Firebase theme allow-lists so all ten themes can be selected consistently.
- Added distinct full-site palettes and visual treatments for navigation, hero areas, section backgrounds, cards and buttons.
- Kept the impact ticker animation running when the pointer is over the ticker.


## Social Page media layout update
- Standardised all Social Page photo and video display frames to a consistent 16:9 landscape ratio, matching the supplied video examples.
- Applied the same frame ratio to the administrator live preview and uploaded-media management thumbnails.
- Kept administrator media controls for editing, hiding/showing, and permanently deleting uploaded photos and videos.


## 24 December 2026 — Homepage header clean-up
- Removed the duplicate location, telephone and email strip from the top of the homepage. Contact details remain available on the Contact page and in the footer.


## Impact page presentation update
- Reworked the digital skills impact figures into the same continuous green impact-card ticker used on the homepage.
- Improved number and label contrast with the homepage green palette and bright text.
- Removed internal editorial notes and the presentation-milestone disclaimer from the public page.
- Kept the ticker running while the pointer is over the cards or text.

## Administration navigation and contact editor update
- Replaced the duplicate quick-access shortcuts and overlapping workspace tabs with one clear Website Pages navigation row (Home, About, Programmes, Impact, Partners, Contact and Donate) and a separate Administration Tools row.
- Each page selection now opens its corresponding workspace and filters the editor so unrelated page fields and cards are hidden.
- Contact editing now explicitly includes email, telephone, cellphone, fax, address and registration details. Contact details can be cleared from the public contact panel, including removing the email address.
- Corrected the public contact panel field mapping so email and registration information remain in their correct rows.

## Page content management update
- Added a page-specific content manager for About, Programmes, Impact and Contact.
- About editing now includes introduction, vision, mission, repeatable vision/mission points, founder details, core values and history text.
- Programmes support adding, editing, hiding/showing, deleting and reordering programme cards, including descriptions and repeatable bullet points; beneficiaries and stakeholder lists are editable too.
- Impact supports adding, editing, hiding/showing, deleting and reordering community and digital-skills impact measures.
- Partners support editable page/CSI copy, partner names and descriptions, logo replacement, visibility, deletion and ordering; existing partner logos are imported into the administration list in browser preview.
- Social Page retains post caption editing, media replacement, hide/show and deletion.
- Contact editing covers organisation details, phone, cellphone, fax, email, address, registration details, page heading and introduction; the map destination follows the saved address.
- Browser-preview content is stored locally. Shared multi-device publishing still requires the Foundation Firebase project configuration and deployed shared content/storage rules.
