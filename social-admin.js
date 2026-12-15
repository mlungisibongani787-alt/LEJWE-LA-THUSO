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
  // LOCAL ADMIN PREVIEW ONLY. This client-side demo login is not secure and
  // must never be used on a public/production deployment. Firebase replaces it.
  const DEMO_USERNAME = 'lejwe-lathuso';
  const DEMO_PASSWORD = '10111';
  const validThemes = ['sage','emerald','olive','mint','moss','jade','botanical','canopy','ecoluxe','heritage','meadow','forestnight'];
  let demoHandlersBound = false;
  const themeNames = {
    sage:'Sage Garden', emerald:'Emerald Grove', olive:'Olive & Cream', mint:'Mint & Forest',
    moss:'Moss & Sand', jade:'Jade & Ivory', botanical:'Botanical Editorial', canopy:'Canopy Contrast',
    ecoluxe:'Eco Luxe', heritage:'Heritage Green', meadow:'Meadow Mosaic', forestnight:'Forest Night'
  };
  const loginForm = $('#adminLoginForm');
  const loginButton = loginForm?.querySelector('button[type="submit"]');
  if (loginButton) loginButton.disabled = false;
  loginForm?.querySelectorAll('input').forEach((field) => { field.disabled = false; field.removeAttribute('aria-disabled'); });
  socialStatus.textContent = 'Social Page preview mode: uploads and likes are local demonstrations until Firebase is connected.';
  authMessage.textContent = 'Preview access is enabled. Sign in to explore the administration dashboard. This temporary preview login is not secure and must be replaced before publishing.';

  const applyPreviewTheme = (theme) => {
    if (!validThemes.includes(theme)) theme = 'sage';
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('lejwe-site-theme', theme);
    const selector = $('#adminThemeSelect'); if (selector) selector.value = theme;
    const status = $('#adminThemeStatus'); if (status) status.textContent = `${themeNames[theme]} is active in this browser preview. Connect Firebase to publish it to all visitors and devices.`;
  };

  function showDashboard() {
    loginPanel?.classList.add('hidden');
    dashboard?.classList.remove('hidden');
    $('#masterAdminPanel')?.classList.remove('hidden');
    $('#adminAuthMessage').textContent = '';
    const previewNotice=document.createElement('div'); previewNotice.className='fineprint'; previewNotice.style.cssText='padding:12px 14px;margin:12px 0;border:1px solid #d6b45b;border-radius:12px;background:#fff8df;color:#5c4a1d'; previewNotice.textContent='LOCAL PREVIEW MODE — This dashboard is for design testing only. Accounts, uploads and theme changes are stored only in this browser. Do not publish this demo login. Connect Firebase to activate secure accounts and website-wide updates.'; dashboard?.prepend(previewNotice);
    $('#adminFunctionDirectory')?.replaceChildren();
    const functions = [
      ['Social Page publishing','Upload photographs and videos with captions.','social.publish'],
      ['Social Page moderation','Review and remove published or draft posts.','social.delete'],
      ['User account creation','Create website user accounts and initial access.','users.create'],
      ['User access management','Edit permissions and suspend or reactivate users.','users.manage'],
      ['Live user monitoring','View active sessions and recent activity.','users.monitor'],
      ['Global website themes','Choose and preview any of the 12 website designs.','themes.manage'],
      ['Website content management','Manage the website content and community updates.','content.manage'],
      ['Administration directory','Review available functions and assigned access.','admin.directory']
    ];
    functions.forEach(([name,detail,permission]) => {
      const card=document.createElement('article'); card.className='admin-function-card';
      const h=document.createElement('h4'); h.textContent=name;
      const d=document.createElement('p'); d.textContent=detail;
      const tag=document.createElement('em'); tag.textContent=`MASTER ADMIN · ${permission}`;
      card.append(h,d,tag); $('#adminFunctionDirectory')?.append(card);
    });
    $('#onlineUserCount').textContent='1';
    $('#managedUserCount').textContent=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]').length;
    const active=$('#activeUserList'); if(active) active.textContent='lejwe-lathuso · Active now (local preview session)';
    const theme=localStorage.getItem('lejwe-site-theme')||'sage';
    applyPreviewTheme(theme);
    const userList=$('#managedUserList');
    const renderUsers=()=>{
      if(!userList) return;
      const users=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]');
      userList.replaceChildren();
      if(!users.length){userList.textContent='No additional user accounts created in this browser preview.';return;}
      users.forEach((u,i)=>{const row=document.createElement('div');row.className='admin-user-row';
        const label=document.createElement('span');label.textContent=`${u.name} · ${u.email} · ${u.role} · ${u.permissions.join(', ')||'No functions assigned'}`;
        const remove=document.createElement('button');remove.type='button';remove.className='btn btn-outline';remove.textContent='Remove';remove.addEventListener('click',()=>{const list=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]');list.splice(i,1);localStorage.setItem('lejwe-demo-users',JSON.stringify(list));$('#managedUserCount').textContent=list.length;renderUsers();});
        row.append(label,remove);userList.append(row);
      });
    };
    renderUsers();
    if (!demoHandlersBound) {
    demoHandlersBound = true;
    $('#createUserForm')?.addEventListener('submit',(event)=>{
      event.preventDefault();
      const permissions=[...document.querySelectorAll('input[name="newPermission"]:checked')].map(el=>el.value);
      const users=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]');
      users.push({name:$('#newUserName').value.trim(),email:$('#newUserEmail').value.trim(),role:$('#newUserRole').value,permissions});
      localStorage.setItem('lejwe-demo-users',JSON.stringify(users));
      $('#userAdminStatus').textContent='Preview account added to this browser only. Firebase is required for real login credentials and shared access.';
      event.target.reset(); $('#managedUserCount').textContent=users.length; renderUsers();
    },{once:true});
    $('#socialPostForm')?.addEventListener('submit',(event)=>{
      event.preventDefault();
      const file=$('#postMedia').files?.[0];
      if(!file){postStatus.textContent='Choose a photograph or video to preview.';return;}
      const url=URL.createObjectURL(file); const caption=$('#postCaption').value.trim();
      const row=document.createElement('article'); row.className='social-post';
      const media=document.createElement(file.type.startsWith('video/')?'video':'img'); media.src=url;
      if(media.tagName==='VIDEO'){media.controls=true;media.playsInline=true;} else {media.alt=caption||'Preview upload';}
      row.append(media); if(caption){const c=document.createElement('p');c.className='post-caption';c.textContent=caption;row.append(c);}
      const note=document.createElement('small');note.textContent='Local preview only — not published to visitors.';row.append(note);$('#adminPostList')?.prepend(row);
      postStatus.textContent='Media preview added. Connect Firebase to publish it online.';event.target.reset();
    });
    const themeSelect=$('#adminThemeSelect');
    if(themeSelect){themeSelect.value=theme;themeSelect.addEventListener('change',()=>applyPreviewTheme(themeSelect.value));}
    } else { const themeSelect=$('#adminThemeSelect'); if(themeSelect) themeSelect.value=theme; }
  }

  loginForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const username=$('#adminEmail').value.trim().toLowerCase();
    const password=$('#adminPassword').value;
    if(username===DEMO_USERNAME && password===DEMO_PASSWORD){
      authMessage.textContent='Preview sign-in successful. Opening the Master Admin Control Centre...';
      showDashboard();
    } else {
      authMessage.textContent='Incorrect preview username or password. Check the details and try again.';
    }
  });
  $('#adminLogout')?.addEventListener('click',()=>{
    dashboard?.classList.add('hidden'); loginPanel?.classList.remove('hidden');
    $('#adminPassword').value=''; authMessage.textContent='You have signed out of the local preview.';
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
  const allowedThemes = new Set(['sage', 'emerald', 'olive', 'mint', 'moss', 'jade', 'botanical', 'canopy', 'ecoluxe', 'heritage', 'meadow', 'forestnight']);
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
    const adminSelector = $('#adminThemeSelect');
    if (adminSelector) adminSelector.value = theme;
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
      const status = $('#adminThemeStatus'); if (status) status.textContent = 'Theme changes are restricted to the Master Admin.';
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
      const status = $('#adminThemeStatus'); if (status) status.textContent = `Published: ${requestedTheme}. The shared theme has been saved.`;
    } catch (error) {
      applySharedTheme(sharedTheme);
      authMessage.textContent = 'The theme could not be published to all visitors. Deploy the updated Firestore rules and check your connection.';
      const status = $('#adminThemeStatus'); if (status) status.textContent = 'Not published. Check Firebase connection and Firestore rules.';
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

  const adminFunctions = [
    {icon:'↥', name:'Social Page publishing', detail:'Upload photographs and videos, add captions and publish community updates.', access:'social.publish', owner:'Assigned publishers'},
    {icon:'♥', name:'Social Page moderation', detail:'Review the published and draft feed and remove posts when authorised.', access:'social.delete', owner:'Assigned moderators'},
    {icon:'♙', name:'Create and manage accounts', detail:'Create staff accounts, review the account directory and change user permissions.', access:'master', owner:'Master Admin only'},
    {icon:'◉', name:'Live user monitoring', detail:'See signed-in users with recent activity and their last reported presence.', access:'master', owner:'Master Admin only'},
    {icon:'◈', name:'Global website themes', detail:'Publish one of the twelve visual themes to every visitor and device.', access:'master', owner:'Master Admin only'},
    {icon:'▦', name:'Administration access directory', detail:'View every managed account, role, assigned permission and account status.', access:'master', owner:'Master Admin only'}
  ];
  function renderAdminFunctionDirectory() {
    const host = $('#adminFunctionDirectory');
    if (!host) return;
    host.replaceChildren();
    adminFunctions.forEach(item => {
      const card = document.createElement('article'); card.className = 'admin-function-card';
      const icon = document.createElement('span'); icon.className = 'admin-function-icon'; icon.textContent = item.icon;
      const content = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = item.name;
      const detail = document.createElement('small'); detail.textContent = item.detail;
      const access = document.createElement('em');
      const enabled = item.access === 'master' ? isMasterAdmin : hasPermission(item.access);
      access.textContent = `${enabled ? 'AVAILABLE' : 'NOT ASSIGNED'} · ${item.owner}`;
      content.append(title, detail, access); card.append(icon, content); host.appendChild(card);
    });
  }
  const adminThemeSelect = $('#adminThemeSelect');
  if (adminThemeSelect) {
    adminThemeSelect.addEventListener('change', () => {
      const theme = adminThemeSelect.value;
      window.dispatchEvent(new CustomEvent('lejwe:theme-selected', {detail:{theme}}));
    });
  }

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
      const meta = document.createElement('small'); meta.textContent = `${person.email} · ${person.role} · ${person.disabled ? 'Suspended' : 'Active'} · Access: ${(person.permissions || []).join(', ') || 'No extra functions assigned'}`;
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
      renderAdminFunctionDirectory();
      authMessage.textContent = isMasterAdmin ? 'Signed in with Master Admin access.' : 'Signed in with authorised publishing access.';
      $('#masterAdminPanel').classList.toggle('hidden', !isMasterAdmin);
      $('#socialPostForm').classList.toggle('hidden', !hasPermission('social.publish'));
      try { await refreshAdminPosts(); } catch (_) { postStatus.textContent = 'Could not load posts. Check Firestore rules.'; }
      if (isMasterAdmin) { renderAdminFunctionDirectory(); try { await refreshManagedUsers(); watchPresence(); } catch (error) { $('#userAdminStatus').textContent = 'User management is not deployed yet. Deploy the Firebase Functions first.'; } }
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
