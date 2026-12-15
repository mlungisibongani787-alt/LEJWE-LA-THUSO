# Lejwe La Thuso: Social Page and Master Admin setup

The website includes a discreet soccer-ball entry point at the bottom-right of the homepage. It opens a secure sign-in page; the image is only a hidden doorway, not a security control. Authentication, custom claims and Firebase rules protect the administration functions.

## 1. Connect Firebase
1. Open the foundation's Firebase project and register a Web App.
2. Put its Web App values in `firebase-config.js` (these browser values are public; security is enforced by Firebase rules). Set `masterAdminEmail` to the Firebase Authentication email for the first Master Admin. The login screen accepts the username `lejwe-lathuso` and maps it to that email address.
3. Enable Authentication providers **Email/Password** and **Anonymous** (anonymous visitors can like posts).
4. Create Firestore and Storage. Enable Cloud Functions and configure billing as required by Firebase.
5. Install Firebase CLI and deploy from this folder: `firebase deploy --only firestore:rules,firestore:indexes,storage,functions`.

## 2. Create the first Master Admin (one-time secure setup)
1. Create the foundation owner's user in Firebase Console → Authentication → Users, using a strong unique password of at least 12 characters. The previously proposed five-character password is too short for Firebase Email/Password authentication and is not safe for an administrator account. Do not put any password in website files, source control or `firebase-config.js`.
2. In a trusted environment with Firebase Admin SDK access (never in this website's browser code), grant the account the Master Admin custom claim:

```js
await getAuth().setCustomUserClaims('FIREBASE_AUTH_USER_UID', {
  admin: true,
  masterAdmin: true,
  permissions: ['social.publish', 'social.delete', 'users.manage', 'presence.view']
});
```

3. Sign out and back in to refresh the ID token. The Master Admin opens the soccer-ball button on the homepage and signs in. The first Master Admin must be provisioned by a trusted project owner; the public website cannot grant itself this role.

## 3. Master Admin sign-in troubleshooting
- The username `lejwe-lathuso` is an alias, not a standalone Firebase username. In `firebase-config.js`, set `masterAdminEmail` to the exact email address of the Master Admin account created in Firebase Authentication.
- Replace every `YOUR_...` Firebase Web App value in `firebase-config.js` with the values from the same Firebase project. If these values are still placeholders, the sign-in form intentionally stays disabled.
- In Firebase Authentication, confirm that the Master Admin email/password account exists and that Email/Password sign-in is enabled.
- In a trusted Firebase Admin SDK environment, set both `admin: true` and `masterAdmin: true` custom claims on that account. Sign out and sign in again so the browser receives the refreshed claims.
- If the account exists but sign-in fails, check the browser console and Firebase Authentication error. The website does not store or verify passwords itself.

## 4. Website-wide theme changes
The twelve theme choices (Sage Garden, Emerald Grove, Olive & Cream, Mint & Forest, Moss & Sand, Jade & Ivory, Botanical Editorial, Canopy Contrast, Eco Luxe, Heritage Green, Meadow Mosaic and Forest Night) are saved to Firestore at `siteSettings/theme`. All website visitors subscribe to that document, so a theme published by the Master Admin is applied across browsers and devices. Only an authenticated Master Admin can save a global theme. Deploy the updated Firestore rules before testing this feature. Until Firebase is configured and deployed, theme selection is only a local preview and cannot synchronize to other visitors.

## 3. User management
The Master Admin Control Centre contains the managed-account directory, assigned permissions, a live activity list, a function directory and the global theme manager. From Master Admin → Create a user account, create an email/password account, choose Editor or Administrator, and select permissions. Accounts and claims are created by the callable Cloud Functions, not by browser-side privileged code. Use a unique temporary password of at least 10 characters and communicate it securely. To change access, select **Edit access** next to a user. Suspending an account disables Firebase Authentication sign-in.

Available permissions: `social.publish` and `social.delete`. Master Admin is not assignable through the public form. The Master Admin account cannot be modified from the user list.

## 5. Active-user count
Signed-in, non-anonymous accounts refresh their presence every 30 seconds. The dashboard counts accounts whose last heartbeat is within two minutes and shows their display name/email. This is an activity estimate, not a guarantee that a browser window is currently visible; a closed browser can remain counted until its heartbeat expires.

## 6. Social Page
Administrators with `social.publish` can upload an image/video and caption. Users with `social.delete` can delete posts. Public visitors can view published posts and like/unlike using an anonymous Firebase identity. Media files are stored in Firebase Storage; post metadata and likes are in Firestore. Maximum media size is 100 MB. Firebase quotas, billing, bandwidth and storage costs apply.

## 7. Security and privacy
- Never place a service-account key in this website folder or client-side JavaScript.
- Deploy the supplied Firestore and Storage rules. Do not make the database publicly writable.
- Protect the first Master Admin credentials and enable multi-factor authentication where available. The public website intentionally contains no administrator password.
- Obtain appropriate consent before publishing identifiable images or videos, especially images of children, and follow POPIA and child-protection obligations.
- The online active-user display is restricted to Master Admin.

## 8. Local preview
Run through a local web server (for example VS Code Live Server), not `file://`, because the site uses ES modules and Firebase.
