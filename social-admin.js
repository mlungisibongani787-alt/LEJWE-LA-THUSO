/* Firebase-backed Social Page and administrator tools.
 * Configure firebase-config.js and the Firebase security rules before deployment.
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  signInAnonymously
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore, collection, addDoc, deleteDoc, doc, getDoc, getDocs,
  onSnapshot, orderBy, query, serverTimestamp, setDoc, where
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {
  getStorage, ref, uploadBytesResumable, getDownloadURL, deleteObject
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js';
import { firebaseConfig } from './firebase-config.js';

const $ = (selector) => document.querySelector(selector);
const loginPanel = $('#adminLoginPanel');
const dashboard = $('#adminDashboard');
const authMessage = $('#adminAuthMessage');
const postStatus = $('#postStatus');
const socialStatus = $('#socialStatus');
const feed = $('#socialFeed');
const configReady = firebaseConfig && firebaseConfig.apiKey &&
  !String(firebaseConfig.apiKey).includes('YOUR_') && firebaseConfig.projectId &&
  !String(firebaseConfig.projectId).includes('YOUR_');

if (!configReady) {
  socialStatus.textContent = 'The Social Page is ready for publishing. Connect the foundation Firebase project to activate shared posts and likes.';
  // Keep the sign-in form usable so the administrator can enter credentials.
  // Authentication itself remains unavailable until the real Firebase project is configured.
  const loginForm = $('#adminLoginForm');
  const loginButton = loginForm?.querySelector('button[type="submit"]');
  if (loginButton) loginButton.disabled = false;
  loginForm?.querySelectorAll('input').forEach((field) => { field.disabled = false; field.removeAttribute('aria-disabled'); });
  authMessage.textContent = 'You can enter your username and password. Sign-in will become active once the foundation Firebase Web App settings and Master Admin email are connected in firebase-config.js and the Firebase rules are deployed.';
  loginForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const username = $('#adminEmail').value.trim();
    const password = $('#adminPassword').value;
    if (!username || !password) {
      authMessage.textContent = 'Enter both your Master Admin username/email and password.';
      return;
    }
    authMessage.textContent = 'Your details have been entered, but sign-in cannot be verified yet because Firebase is not connected. Configure the foundation Firebase project to activate administrator login.';
  });
} else {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  let isAdmin = false;
  let isMasterAdmin = false;
  let currentPermissions = [];
  let unsubscribePosts = null;
  let unsubscribePresence = null;
  let presenceTimer = null;
  const functions = getFunctions(app);
  const createManagedUser = httpsCallable(functions, 'createManagedUser');
  const updateManagedUser = httpsCallable(functions, 'updateManagedUser');
  const listManagedUsers = httpsCallable(functions, 'listManagedUsers');
  const allowedThemes = new Set(['sage', 'emerald', 'olive', 'mint', 'moss', 'jade']);
  const sharedThemeRef = doc(db, 'siteSettings', 'theme');
  let sharedTheme = 'sage';
  let themeWriteInProgress = false;

  function applySharedTheme(theme) {
    if (!allowedThemes.has(theme)) theme = 'sage';
    sharedTheme = theme;
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('lejwe-site-theme', theme);
    const selector = $('#themeSelect');
    if (selector) selector.value = theme;
  }

  // Every visitor subscribes to the same Firestore setting, so a theme
  // selected and saved by the Master Admin propagates to all browsers.
  onSnapshot(sharedThemeRef, async (snapshot) => {
    if (snapshot.exists() && allowedThemes.has(snapshot.data().theme)) {
      applySharedTheme(snapshot.data().theme);
    } else if (!snapshot.exists()) {
      // Do not let public visitors create global settings. The first theme
      // document is created when the authenticated Master Admin saves a theme.
      applySharedTheme('sage');
    }
  }, () => {
    // Keep the site usable if Firebase is temporarily unavailable.
    applySharedTheme(sharedTheme);
  });

  window.addEventListener('lejwe:theme-selected', async (event) => {
    const requestedTheme = event.detail?.theme;
    if (!allowedThemes.has(requestedTheme)) return;
    if (!isMasterAdmin) {
      // Only the Master Admin can change the theme for everyone.
      applySharedTheme(sharedTheme);
      authMessage.textContent = 'Only the Master Admin can publish a website-wide theme change. Sign in through the soccer-ball administration button.';
      return;
    }
    themeWriteInProgress = true;
    try {
      await setDoc(sharedThemeRef, {
        theme: requestedTheme,
        updatedAt: serverTimestamp(),
        updatedBy: auth.currentUser.uid
      }, { merge: true });
      applySharedTheme(requestedTheme);
      authMessage.textContent = `Website-wide theme changed to ${requestedTheme}. All visitors will see the update.`;
    } catch (error) {
      applySharedTheme(sharedTheme);
      authMessage.textContent = 'The theme could not be published to all visitors. Deploy the updated Firestore rules and check your connection.';
    } finally { themeWriteInProgress = false; }
  });

  const escapeDate = (stamp) => stamp?.toDate ? stamp.toDate().toLocaleString('en-ZA') : 'Just published';
  const safeText = (value) => String(value || '');

  async function ensureVisitorSession() {
    if (!auth.currentUser) await signInAnonymously(auth);
  }

  function makePostCard(postId, post) {
    const article = document.createElement('article');
    article.className = 'social-post';
    const media = document.createElement(post.mediaType === 'video' ? 'video' : 'img');
    media.src = post.mediaUrl;
    if (post.mediaType === 'video') {
      media.controls = true;
      media.playsInline = true;
      media.preload = 'metadata';
    } else {
      media.alt = post.caption ? `Community post: ${safeText(post.caption).slice(0, 100)}` : 'Community photograph';
      media.loading = 'lazy';
    }
    article.appendChild(media);
    if (post.caption) {
      const caption = document.createElement('p');
      caption.className = 'post-caption';
      caption.textContent = post.caption;
      article.appendChild(caption);
    }
    const meta = document.createElement('div');
    meta.className = 'post-meta';
    meta.textContent = escapeDate(post.createdAt);
    article.appendChild(meta);
    const actions = document.createElement('div');
    actions.className = 'post-actions';
    const like = document.createElement('button');
    like.className = 'like-button';
    like.type = 'button';
    like.textContent = '♥ Like';
    const count = document.createElement('span');
    count.className = 'post-meta';
    actions.append(like, count);
    article.appendChild(actions);

    const likesRef = collection(db, 'socialPosts', postId, 'likes');
    const updateLikeCount = async () => {
      try {
        const allLikes = await getDocs(likesRef);
        count.textContent = `${allLikes.size} ${allLikes.size === 1 ? 'like' : 'likes'}`;
        const userLike = auth.currentUser ? await getDoc(doc(likesRef, auth.currentUser.uid)) : null;
        like.textContent = userLike?.exists() ? '♥ Liked' : '♥ Like';
      } catch (error) {
        count.textContent = 'Likes unavailable';
      }
    };
    like.addEventListener('click', async () => {
      like.disabled = true;
      try {
        await ensureVisitorSession();
        const ownLike = doc(likesRef, auth.currentUser.uid);
        const existing = await getDoc(ownLike);
        if (existing.exists()) await deleteDoc(ownLike);
        else await setDoc(ownLike, { uid: auth.currentUser.uid, createdAt: serverTimestamp() });
        await updateLikeCount();
      } catch (error) {
        socialStatus.textContent = 'Likes could not be updated. Please try again.';
      } finally { like.disabled = false; }
    });
    updateLikeCount();
    return article;
  }

  function renderPosts(snapshot) {
    feed.replaceChildren();
    if (snapshot.empty) {
      socialStatus.textContent = 'No community updates have been published yet. Please check back soon.';
      return;
    }
    socialStatus.textContent = '';
    snapshot.forEach((item) => {
      const post = item.data();
      if (post.published === true) feed.appendChild(makePostCard(item.id, post));
    });
  }

  function startPublicFeed() {
    if (unsubscribePosts) unsubscribePosts();
    const postsQuery = query(collection(db, 'socialPosts'), where('published', '==', true), orderBy('createdAt', 'desc'));
    unsubscribePosts = onSnapshot(postsQuery, renderPosts, () => {
      socialStatus.textContent = 'Community updates are temporarily unavailable.';
    });
  }

  async function refreshAdminPosts() {
    const host = $('#adminPostList');
    host.replaceChildren();
    const snapshot = await getDocs(query(collection(db, 'socialPosts'), orderBy('createdAt', 'desc')));
    if (snapshot.empty) {
      host.textContent = 'No posts uploaded yet.';
      return;
    }
    snapshot.forEach((item) => {
      const data = item.data();
      const row = document.createElement('div');
      row.className = 'admin-post-row';
      const label = document.createElement('span');
      label.textContent = `${data.mediaType === 'video' ? 'Video' : 'Photo'} · ${(data.caption || 'No caption').slice(0, 65)} · ${data.published ? 'Published' : 'Draft'}`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Delete';
      remove.disabled = !(isMasterAdmin || hasPermission('social.delete'));
      remove.addEventListener('click', async () => {
        if (!hasPermission('social.delete')) return;
        if (!confirm('Delete this post permanently?')) return;
        try {
          await deleteDoc(doc(db, 'socialPosts', item.id));
          if (data.storagePath) await deleteObject(ref(storage, data.storagePath));
          await refreshAdminPosts();
        } catch (error) { postStatus.textContent = 'Could not delete this post. Check administrator permissions.'; }
      });
      row.append(label, remove);
      host.appendChild(row);
    });
  }

  const hasPermission = (permission) => isMasterAdmin || currentPermissions.includes(permission);

  async function updatePresence(active = true) {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) return;
    try {
      await setDoc(doc(db, 'userPresence', user.uid), {
        uid: user.uid, email: user.email || '', displayName: user.displayName || user.email || 'Website user',
        active, lastSeen: serverTimestamp()
      }, { merge: true });
    } catch (_) { /* Presence is an optional dashboard feature. */ }
  }

  function watchPresence() {
    if (unsubscribePresence) unsubscribePresence();
    unsubscribePresence = onSnapshot(collection(db, 'userPresence'), (snapshot) => {
      const cutoff = Date.now() - 120000;
      const active = snapshot.docs.map(d => d.data()).filter(d => d.active !== false && d.lastSeen?.toDate && d.lastSeen.toDate().getTime() >= cutoff);
      $('#onlineUserCount').textContent = String(active.length);
      const host = $('#activeUserList'); host.replaceChildren();
      if (!active.length) { host.textContent = 'No users active in the last 2 minutes.'; return; }
      active.forEach(person => {
        const row = document.createElement('div'); row.className = 'managed-user';
        const label = document.createElement('span'); label.textContent = person.displayName || person.email || 'Website user';
        const meta = document.createElement('small'); meta.textContent = person.email || 'Signed in'; label.appendChild(meta);
        const status = document.createElement('span'); status.innerHTML = '<span class="online-dot"></span>Active';
        row.append(label, status); host.appendChild(row);
      });
    }, () => { $('#activeUserList').textContent = 'Live user presence is unavailable. Check Firestore permissions.'; });
  }

  async function refreshManagedUsers() {
    const result = await listManagedUsers();
    const users = result.data.users || [];
    $('#managedUserCount').textContent = String(users.length);
    const host = $('#managedUserList'); host.replaceChildren();
    if (!users.length) { host.textContent = 'No managed user accounts yet.'; return; }
    users.forEach(person => {
      const row = document.createElement('div'); row.className = 'managed-user';
      const info = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = person.displayName || person.email;
      const meta = document.createElement('small'); meta.textContent = `${person.email} · ${person.role} · ${person.disabled ? 'Suspended' : 'Active'}`;
      info.append(name, meta);
      const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit access';
      edit.addEventListener('click', async () => {
        const permissionChoices = ['social.publish','social.delete'];
        const current = new Set(person.permissions || []);
        const promptText = `Edit access for ${person.email}. Enter permissions separated by commas:
${permissionChoices.join(', ')}

Current: ${(person.permissions || []).join(', ')}`;
        const entered = window.prompt(promptText, [...current].join(', '));
        if (entered === null) return;
        const permissions = entered.split(',').map(x => x.trim()).filter(x => permissionChoices.includes(x));
        const disabled = window.confirm('Press OK to suspend this account. Press Cancel to keep/reactivate it.');
        try {
          await updateManagedUser({ uid: person.uid, permissions, disabled });
          await refreshManagedUsers();
          $('#userAdminStatus').textContent = 'User access updated.';
        } catch (error) { $('#userAdminStatus').textContent = error.message || 'Could not update this user.'; }
      });
      row.append(info, edit); host.appendChild(row);
    });
  }

  onAuthStateChanged(auth, async (user) => {
    isAdmin = false;
    isMasterAdmin = false;
    currentPermissions = [];
    if (user && !user.isAnonymous) {
      try {
        const token = await user.getIdTokenResult(true);
        isMasterAdmin = token.claims.masterAdmin === true;
        currentPermissions = Array.isArray(token.claims.permissions) ? token.claims.permissions : [];
        isAdmin = token.claims.admin === true || isMasterAdmin || currentPermissions.includes('social.publish') || currentPermissions.includes('social.delete');
      } catch (_) { isAdmin = false; isMasterAdmin = false; currentPermissions = []; }
    }
    loginPanel.classList.toggle('hidden', isAdmin);
    dashboard.classList.toggle('hidden', !isAdmin);
    if (isAdmin) {
      authMessage.textContent = isMasterAdmin ? 'Signed in with Master Admin access.' : 'Signed in with authorised publishing access.';
      $('#masterAdminPanel').classList.toggle('hidden', !isMasterAdmin);
      $('#socialPostForm').classList.toggle('hidden', !hasPermission('social.publish'));
      try { await refreshAdminPosts(); } catch (_) { postStatus.textContent = 'Could not load posts. Check Firestore rules.'; }
      if (isMasterAdmin) { try { await refreshManagedUsers(); watchPresence(); } catch (error) { $('#userAdminStatus').textContent = 'User management is not deployed yet. Deploy the Firebase Functions first.'; } }
    } else { $('#masterAdminPanel').classList.add('hidden'); }
    if (user && !user.isAnonymous) {
      if (presenceTimer) clearInterval(presenceTimer);
      updatePresence(true); presenceTimer = setInterval(() => updatePresence(true), 30000);
    } else if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
  });

  $('#adminLoginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    authMessage.textContent = 'Signing in...';
    try {
      const loginName = $('#adminEmail').value.trim();
      const authEmail = loginName.toLowerCase() === String(firebaseConfig.masterAdminUsername || '').toLowerCase()
        ? String(firebaseConfig.masterAdminEmail || '')
        : loginName;
      if (!authEmail || authEmail.startsWith('SET_')) {
        throw new Error('The Master Admin username is reserved. Add the Master Admin Firebase email in firebase-config.js before signing in.');
      }
      await signInWithEmailAndPassword(auth, authEmail, $('#adminPassword').value);
      const token = await auth.currentUser.getIdTokenResult(true);
      if (token.claims.admin !== true && token.claims.masterAdmin !== true) {
        await signOut(auth);
        throw new Error('This account has not been granted administrator access.');
      }
      authMessage.textContent = 'Signed in successfully.';
    } catch (error) {
      const code = error.code || '';
      const friendly = code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found'
        ? 'The username/email or password is incorrect. Confirm that lejwe-lathuso is mapped to the correct Master Admin Firebase email and that the account exists.'
        : code === 'auth/operation-not-allowed'
          ? 'Email/Password sign-in is disabled. Enable it under Firebase Authentication → Sign-in method.'
          : error.message || 'Sign-in failed. Check the Firebase configuration and administrator account.';
      authMessage.textContent = friendly;
    }
  });

  $('#adminLogout').addEventListener('click', () => signOut(auth));

  $('#socialPostForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!hasPermission('social.publish')) { postStatus.textContent = 'Your account does not have permission to publish posts.'; return; }
    const file = $('#postMedia').files[0];
    const caption = $('#postCaption').value.trim();
    if (!file) { postStatus.textContent = 'Choose a photograph or video first.'; return; }
    if (file.size > 100 * 1024 * 1024) { postStatus.textContent = 'The selected file is larger than 100 MB.'; return; }
    if (!(file.type.startsWith('image/') || file.type.startsWith('video/'))) { postStatus.textContent = 'Only image and video files are accepted.'; return; }
    const submit = event.submitter;
    submit.disabled = true;
    postStatus.textContent = 'Uploading media...';
    const storagePath = `social-posts/${auth.currentUser.uid}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const fileRef = ref(storage, storagePath);
    try {
      const task = uploadBytesResumable(fileRef, file, { contentType: file.type });
      await new Promise((resolve, reject) => task.on('state_changed', (state) => {
        const pct = Math.round((state.bytesTransferred / state.totalBytes) * 100);
        postStatus.textContent = `Uploading... ${pct}%`;
      }, reject, resolve));
      const mediaUrl = await getDownloadURL(fileRef);
      await addDoc(collection(db, 'socialPosts'), {
        caption, mediaUrl, mediaType: file.type.startsWith('video/') ? 'video' : 'image',
        storagePath, published: $('#postPublish').checked,
        createdAt: serverTimestamp(), createdBy: auth.currentUser.uid
      });
      $('#socialPostForm').reset();
      postStatus.textContent = 'Upload complete. Your update has been saved.';
      await refreshAdminPosts();
    } catch (error) {
      postStatus.textContent = error.message || 'Upload failed. Check Firebase Storage and Firestore permissions.';
    } finally { submit.disabled = false; }
  });

  $('#createUserForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isMasterAdmin) return;
    const permissions = [...document.querySelectorAll('input[name="newPermission"]:checked')].map(el => el.value);
    const submit = event.submitter; submit.disabled = true;
    $('#userAdminStatus').textContent = 'Creating user account...';
    try {
      await createManagedUser({
        displayName: $('#newUserName').value.trim(), email: $('#newUserEmail').value.trim(),
        password: $('#newUserPassword').value, role: $('#newUserRole').value, permissions
      });
      $('#createUserForm').reset();
      $('#userAdminStatus').textContent = 'Account created. The user can now sign in with the supplied email and password.';
      await refreshManagedUsers();
    } catch (error) { $('#userAdminStatus').textContent = error.message || 'Could not create this account.'; }
    finally { submit.disabled = false; }
  });

  window.addEventListener('pagehide', () => { updatePresence(false); });
  startPublicFeed();
}
