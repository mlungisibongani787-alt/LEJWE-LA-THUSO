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
  authMessage.textContent = 'Administrator access will activate after the Firebase configuration is added.';
  $('#adminLoginForm button[type="submit"]').disabled = true;
  document.querySelectorAll('#adminLoginForm input').forEach((field) => { field.disabled = true; });
} else {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  let isAdmin = false;
  let unsubscribePosts = null;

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
      remove.addEventListener('click', async () => {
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

  onAuthStateChanged(auth, async (user) => {
    isAdmin = false;
    if (user && !user.isAnonymous) {
      try {
        const token = await user.getIdTokenResult(true);
        isAdmin = token.claims.admin === true;
      } catch (_) { isAdmin = false; }
    }
    loginPanel.classList.toggle('hidden', isAdmin);
    dashboard.classList.toggle('hidden', !isAdmin);
    if (isAdmin) {
      authMessage.textContent = 'Signed in with administrator permissions.';
      try { await refreshAdminPosts(); } catch (_) { postStatus.textContent = 'Could not load posts. Check Firestore rules.'; }
    }
  });

  $('#adminLoginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    authMessage.textContent = 'Signing in...';
    try {
      await signInWithEmailAndPassword(auth, $('#adminEmail').value.trim(), $('#adminPassword').value);
      const token = await auth.currentUser.getIdTokenResult(true);
      if (token.claims.admin !== true) {
        await signOut(auth);
        throw new Error('This account has not been granted administrator access.');
      }
      authMessage.textContent = 'Signed in successfully.';
    } catch (error) { authMessage.textContent = error.message || 'Sign-in failed. Please check your details.'; }
  });

  $('#adminLogout').addEventListener('click', () => signOut(auth));

  $('#socialPostForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isAdmin) { postStatus.textContent = 'Administrator access is required.'; return; }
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

  startPublicFeed();
}
