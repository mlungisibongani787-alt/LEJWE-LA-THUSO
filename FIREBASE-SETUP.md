# Social Page and Administrator setup

The Social Page is integrated with Firebase Authentication, Cloud Firestore and Cloud Storage. The website ZIP is Firebase-ready, but shared publishing and likes will only work after the foundation connects its own Firebase project. No passwords, private keys or Firebase project credentials are included in this ZIP.

## 1. Connect the Firebase project

1. Open the foundation's Firebase project in the Firebase Console.
2. Register a Web App and copy its Firebase web configuration.
3. Replace the placeholder values in `firebase-config.js` with that configuration.
4. Enable **Authentication → Sign-in method → Email/Password** and **Anonymous**.
5. Create a Firestore database and enable Cloud Storage.
6. Deploy the rules below (or the supplied `firestore.rules` and `storage.rules`).

## 2. Create the administrator account

1. In Firebase Authentication, add the administrator's email/password account.
2. Use a trusted server-side Firebase Admin SDK environment to grant that account the custom claim `admin: true`. Never put a service-account key in this website folder or in browser JavaScript.
3. Example server-side Node.js operation (run only in a secured, trusted environment after initializing the Firebase Admin SDK):

```js
await getAuth().setCustomUserClaims('FIREBASE_AUTH_USER_UID', { admin: true });
```

4. Sign out and sign back in on the website so the refreshed ID token contains the administrator claim.
5. Open **Administration** in the website footer. The administrator can upload an image/video, add a caption and publish it. Drafts are visible only to administrators.

## 3. Firestore and Storage rules

Deploy `firestore.rules` and `storage.rules` from this folder. These rules allow public visitors to read published posts and like them using anonymous sign-in. Only an authenticated user with the server-issued `admin` custom claim can create, update or delete posts and upload/delete media. Do not weaken these rules to make uploads work.

## 4. Publishing and operation

- Uploaded images and videos are stored in Cloud Storage under `social-posts/`.
- Post captions, media URLs, publication state and timestamps are stored in the `socialPosts` Firestore collection.
- Likes are stored once per visitor under `socialPosts/{postId}/likes/{visitorUid}`, preventing duplicate likes from the same signed-in browser identity.
- The upload interface accepts images and common video formats up to 100 MB. Firebase plan quotas, storage costs and bandwidth limits still apply.
- Configure Firebase billing/usage alerts and review POPIA requirements before collecting or publishing identifiable images or personal information. Obtain appropriate consent before posting photographs/videos of children.

## 5. Local preview

Because the site uses JavaScript modules and Firebase's browser SDK, preview it through a local web server (for example, VS Code Live Server) rather than opening `index.html` directly as a `file://` URL.

Until the Firebase configuration and administrator claim are set, the existing homepage and original community videos remain available, while the shared feed displays a short connection message and administration sign-in stays inactive.
