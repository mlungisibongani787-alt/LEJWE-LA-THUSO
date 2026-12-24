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
  // LOCAL PREVIEW ONLY: browser-local demo, never a production authentication system.
  const DEMO_USERNAME='lejwe-lathuso', DEMO_PASSWORD='10111';
  const validThemes=['sage','canopy','vivid','horizon','rosewater','coastal','midnight'];
  const themeNames={sage:'Sage',canopy:'Canopy Contrast',vivid:'Vivid Spectrum',horizon:'Clear Horizon',rosewater:'Rosewater Charm',coastal:'Coastal Calm',midnight:'Midnight Luxe'};
  const loginForm=$('#adminLoginForm'); let editingPostId=null, rotation=0, previewObjectUrl=null, previewBlob=null, previewType=null, homeVideoUrl=null, additionalHomeVideoUrls=[];
  const dbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open('lejwe-lathuso-preview',1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('posts'))db.createObjectStore('posts',{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  async function allPosts(){const db=await dbPromise;return new Promise((resolve,reject)=>{const r=db.transaction('posts').objectStore('posts').getAll();r.onsuccess=()=>resolve(r.result.sort((a,b)=>b.createdAt-a.createdAt));r.onerror=()=>reject(r.error);});}
  async function savePost(post){const db=await dbPromise;return new Promise((resolve,reject)=>{const r=db.transaction('posts','readwrite').objectStore('posts').put(post);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);});}
  async function removePost(id){const db=await dbPromise;return new Promise((resolve,reject)=>{const r=db.transaction('posts','readwrite').objectStore('posts').delete(id);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);});}
  const makeMedia=(post,preview=false)=>{const el=document.createElement(post.mediaType==='video'?'video':'img');const url=URL.createObjectURL(post.mediaBlob);el.src=url;if(post.mediaType==='video'){el.controls=true;el.playsInline=true;el.preload='metadata';}else{el.alt=post.caption||'Community update';el.loading='lazy';}el.style.transform=`rotate(${post.rotation||0}deg)`;el.style.aspectRatio='16 / 9';el.style.width='100%';el.style.height='auto';el.style.objectFit=post.mediaType==='video'?'contain':(((post.rotation||0)%180)?'contain':(post.fit||'cover'));el.style.objectPosition=post.position||'center';return el;};
  const setTheme=(theme)=>{if(!validThemes.includes(theme))theme='sage';document.documentElement.dataset.theme=theme;localStorage.setItem('lejwe-site-theme',theme);const sel=$('#adminThemeSelect');if(sel)sel.value=theme;const st=$('#adminThemeStatus');if(st)st.textContent=`${themeNames[theme]} is active in this browser preview. Firebase is required to publish it to other devices.`;};
  function setWorkspace(name){
    document.querySelectorAll('.admin-workspace').forEach(p=>p.classList.toggle('active',p.id===`adminWorkspace${name[0].toUpperCase()}${name.slice(1)}`));
    document.querySelectorAll('[data-admin-tab]').forEach(b=>b.classList.toggle('active',b.dataset.adminTab===name));
    document.querySelectorAll('[data-admin-page]').forEach(b=>b.classList.remove('active'));
  }
  function setPageView(page){
    const workspaceMap={home:'homepage',about:'sitecontent',programmes:'settings',impact:'sitecontent',partners:'sitecontent',contact:'sitecontent',donate:'settings'};
    setWorkspace(workspaceMap[page]||'homepage');
    document.querySelectorAll('[data-admin-page]').forEach(b=>b.classList.toggle('active',b.dataset.adminPage===page));
    const site=$('#adminWorkspaceSitecontent'), settings=$('#adminWorkspaceSettings');
    if(site){
      const fieldGroups={about:['editOrgName','editHistory','editUpdatedDate'],impact:['editImpactValue0','editImpactLabel0','editImpactValue1','editImpactLabel1','editImpactValue2','editImpactLabel2'],contact:['editPhone','editCell','editFax','editEmail','editAddress','editRegistration']};
      site.querySelectorAll('#siteDetailsForm .field').forEach(f=>{const input=f.querySelector('input,textarea,select');f.hidden=!(fieldGroups[page]||[]).includes(input?.id);});
      const saveForm=site.querySelector('#siteDetailsForm'); if(saveForm)saveForm.hidden=page==='partners';
      const partner=site.querySelector('.partner-upload-form');if(partner)partner.hidden=page!=='partners';
      const other=site.querySelector('.admin-panel-card:not(#siteDetailsForm):not(.partner-upload-form)');if(other)other.hidden=true;
      const title=site.querySelector('.admin-workspace-title h3');if(title)title.textContent=({about:'About page content',impact:'Impact page content',partners:'Partners page content',contact:'Contact page content'})[page]||'Page content editor';
      const desc=site.querySelector('.admin-workspace-title p');if(desc)desc.textContent=({about:'Edit the organisation identity and history shown on the About page.',impact:'Edit the impact figures and their descriptions shown on the Impact page.',partners:'Add, update, reorder or remove partner names and logos.',contact:'Manage every public contact detail, including telephone, cellphone, fax, email and address.'})[page]||'';
    }
    if(settings){
      const donate=$('#donateAdminShortcut'),programme=$('#programmesAdminCard');
      if(donate)donate.hidden=page!=='donate';
      if(programme)programme.hidden=page!=='programmes';
      settings.querySelectorAll('.admin-settings-grid').forEach(el=>el.hidden=page!=='programmes');
      settings.querySelectorAll('.admin-settings-grid .admin-brief-form').forEach(el=>{el.hidden=page!=='programmes'||el.id!=='programmesAdminCard';});
      const title=settings.querySelector('.admin-workspace-title h3');if(title)title.textContent=page==='donate'?'Donate page editor':'Programmes page editor';
      const desc=settings.querySelector('.admin-workspace-title p');if(desc)desc.textContent=page==='donate'?'Manage donation information and contribution details.':'Manage programmes and services content.';
    }
    const target=workspaceMap[page]==='sitecontent'?(page==='partners'?$('#partnerUploadForm'):page==='about'?$('#editOrgName'):page==='impact'?$('#editImpactValue0'):$('#editEmail')):page==='programmes'?$('#programmesPrompt'):page==='donate'?$('#donatePrompt'):$('#homepageContentForm');
    target?.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  document.querySelectorAll('[data-admin-tab]').forEach(b=>b.addEventListener('click',()=>setWorkspace(b.dataset.adminTab)));
  document.querySelectorAll('[data-admin-page]').forEach(b=>b.addEventListener('click',()=>setPageView(b.dataset.adminPage)));
  const previewNotice=document.createElement('div');previewNotice.className='fineprint';previewNotice.style.cssText='padding:12px 14px;margin:14px 0;border:1px solid #d6b45b;border-radius:12px;background:#fff8df;color:#5c4a1d';previewNotice.textContent='LOCAL PREVIEW MODE — media, accounts and content changes are saved only in this browser. This temporary login is for visual testing only. Connect Firebase before publishing.';
  if(loginForm){loginForm.querySelectorAll('input,button').forEach(x=>x.disabled=false);}
  authMessage.textContent='Preview sign-in is available. Use the temporary demonstration credentials to explore the control centre.';
  socialStatus.textContent='Community posts published in this preview appear immediately below and are stored in this browser.';
  function showDashboard(){loginPanel?.classList.add('hidden');dashboard?.classList.remove('hidden');$('#masterAdminPanel')?.classList.remove('hidden');dashboard?.prepend(previewNotice);$('#adminAuthMessage').textContent='';setPageView('home');
    const funcs=[['Social Page publishing','Upload, caption and publish photographs or videos.','social.publish'],['Social Page editing & moderation','Edit captions, rotate, hide, restore or delete uploads.','social.manage'],['User account management','Create preview accounts and assign website permissions.','users.manage'],['Homepage content editor','Update the slogan, introduction and featured video.','homepage.manage'],['Website theme studio','Select from the seven approved website themes.','themes.manage'],['Page content management','Open each website page from the page tabs and edit its relevant content.','content.manage'],['Active-user overview','View the current local preview session.','users.monitor'],['Administration directory','Review the available management workspaces.','admin.directory']];
    const dir=$('#adminFunctionDirectory');if(dir){dir.replaceChildren();funcs.forEach(([n,d,p])=>{const card=document.createElement('article');card.className='admin-function-card';const h=document.createElement('h4');h.textContent=n;const desc=document.createElement('p');desc.textContent=d;const tag=document.createElement('em');tag.textContent=`MASTER ADMIN · ${p}`;card.append(h,desc,tag);dir.append(card);});}
    $('#onlineUserCount').textContent='1';$('#activeUserList').textContent='lejwe-lathuso · Active now (local preview session)';
    const users=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]');$('#managedUserCount').textContent=users.length;
    const theme=localStorage.getItem('lejwe-site-theme')||'sage';setTheme(theme);
    $('#homeSlogan').value=localStorage.getItem('lejwe-home-slogan')||'Stronger roots. Brighter futures. Together.';$('#homeEyebrow').value=localStorage.getItem('lejwe-home-eyebrow')||'Rooted in community. Growing together.';$('#homeIntro').value=localStorage.getItem('lejwe-home-intro')||'Standing alongside children, young people and families in Dobsonville and Meadowlands — nurturing early learning, providing food support, empowering youth and building stronger communities across Soweto.';renderUsers();renderAdminPosts();renderPublicPosts();renderPartnerUploads();
  }
  async function renderPublicPosts(){if(!feed)return;feed.replaceChildren();const posts=await allPosts();const visible=posts.filter(p=>p.published&&!p.hidden&&p.kind!=='homepage'&&p.kind!=='partner');for(const p of visible){const card=document.createElement('article');card.className='social-post';card.append(makeMedia(p));if(p.caption){const cap=document.createElement('p');cap.className='post-caption';cap.textContent=p.caption;card.append(cap);}const actions=document.createElement('div');actions.className='post-actions';const like=document.createElement('button');like.type='button';like.className='like-button';const liked=(JSON.parse(localStorage.getItem('lejwe-liked-posts')||'[]')).includes(p.id);like.textContent=liked?'♥ Liked':'♡ Like';const count=document.createElement('span');count.className='post-meta';count.textContent=`${p.likes||0} likes`;like.addEventListener('click',async()=>{const ids=JSON.parse(localStorage.getItem('lejwe-liked-posts')||'[]');const now=ids.includes(p.id);const next=now?ids.filter(x=>x!==p.id):[...ids,p.id];localStorage.setItem('lejwe-liked-posts',JSON.stringify(next));p.likes=Math.max(0,(p.likes||0)+(now?-1:1));await savePost(p);renderPublicPosts();});actions.append(like,count);card.append(actions);feed.append(card);}if(!visible.length){const empty=document.createElement('p');empty.className='fineprint';empty.textContent='No community posts have been published yet. New posts will appear here as soon as the administrator publishes them.';feed.append(empty);}const c=$('#adminPostCount');if(c)c.textContent=posts.filter(p=>p.kind!=='homepage'&&p.kind!=='partner').length;}
  async function renderPartnerUploads(){
    const grid=$('.partner-grid');if(!grid)return;
    grid.querySelectorAll('[data-uploaded-partner="true"]').forEach(el=>el.remove());
    const partners=(await allPosts()).filter(p=>p.kind==='partner'&&p.published&&!p.hidden);
    for(const p of partners){
      const card=document.createElement('article');card.className='partner partner-logo partner-uploaded';card.dataset.uploadedPartner='true';
      const img=document.createElement('img');img.src=URL.createObjectURL(p.mediaBlob);img.alt=`${p.caption} logo`;img.loading='lazy';
      const name=document.createElement('span');name.textContent=p.caption;card.append(img,name);grid.append(card);
    }
    const adminList=$('#partnerAdminList');if(adminList){adminList.replaceChildren();
      const all=(await allPosts()).filter(p=>p.kind==='partner');
      if(!all.length){adminList.textContent='No partner logos uploaded yet.';return;}
      for(const p of all){const row=document.createElement('article');row.className='admin-managed-post';const title=document.createElement('strong');title.textContent=p.caption;const status=document.createElement('span');status.className='fineprint';status.textContent=p.hidden?'Hidden':'Visible on website';const del=document.createElement('button');del.type='button';del.className='btn btn-outline';del.textContent='Delete';del.addEventListener('click',async()=>{if(confirm(`Delete ${p.caption} from the Partners section?`)){await removePost(p.id);await renderPartnerUploads();}});row.append(title,status,del);adminList.append(row);}
    }
  }
  async function renderAdminPosts(){const list=$('#adminPostList');if(!list)return;list.replaceChildren();const posts=(await allPosts()).filter(p=>p.kind!=='homepage'&&p.kind!=='partner');if(!posts.length){list.textContent='No pictures or videos have been uploaded yet.';return;}for(const p of posts){const card=document.createElement('article');card.className='admin-managed-post';card.append(makeMedia(p));const body=document.createElement('div');const title=document.createElement('strong');title.textContent=p.mediaType==='video'?'Video story':'Photo story';const caption=document.createElement('p');caption.textContent=p.caption||'No caption added';const status=document.createElement('span');status.className=p.hidden?'post-hidden-label':'fineprint';status.textContent=p.hidden?'Hidden from visitors':p.published?'Published':'Draft';const actions=document.createElement('div');actions.className='admin-post-actions';const btn=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn btn-outline';b.textContent=label;b.addEventListener('click',fn);return b;};actions.append(btn('Edit',()=>loadPostForEdit(p)),btn(p.hidden?'Show':'Hide',async()=>{p.hidden=!p.hidden;await savePost(p);renderAdminPosts();renderPublicPosts();}),btn('Delete',async()=>{if(confirm('Permanently delete this uploaded story?')){await removePost(p.id);renderAdminPosts();renderPublicPosts();}}));body.append(title,caption,status,actions);card.append(body);list.append(card);}}
  function renderUsers(){const list=$('#managedUserList');if(!list)return;const users=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]');list.replaceChildren();if(!users.length){list.textContent='No additional preview accounts have been created.';return;}users.forEach((u,i)=>{const row=document.createElement('div');row.className='admin-user-row';const text=document.createElement('span');text.textContent=`${u.name} · ${u.email} · ${u.role} · ${u.permissions.join(', ')||'No functions assigned'}`;const del=document.createElement('button');del.type='button';del.className='btn btn-outline';del.textContent='Remove';del.addEventListener('click',()=>{const arr=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]');arr.splice(i,1);localStorage.setItem('lejwe-demo-users',JSON.stringify(arr));$('#managedUserCount').textContent=arr.length;renderUsers();});row.append(text,del);list.append(row);});}
  function renderEditorPreview(){
    const frame=$('#adminMediaPreviewFrame'); if(!frame)return;
    frame.replaceChildren();
    const label=document.createElement('p');label.className='preview-label';label.textContent='Social Page · visitor view';frame.append(label);
    if(!previewBlob){const empty=document.createElement('span');empty.textContent='Choose a photo or video to preview';frame.append(empty);return;}
    if(previewObjectUrl)URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl=URL.createObjectURL(previewBlob);
    const el=document.createElement(previewType==='video'?'video':'img');el.src=previewObjectUrl;
    if(previewType==='video'){el.controls=true;el.muted=true;el.playsInline=true;el.preload='metadata';}
    else{el.alt=$('#postCaption')?.value.trim()||'Community update preview';}
    el.style.width='100%';el.style.height='auto';el.style.aspectRatio='16 / 9';el.style.maxHeight='none';
    el.style.objectFit=previewType==='video'?'contain':((rotation%180)?'contain':($('#postFit')?.value||'cover'));
    el.style.objectPosition=$('#postPosition')?.value||'center';
    el.style.transform=`rotate(${rotation}deg)`;el.style.transformOrigin='center center';
    frame.append(el);
    const caption=document.createElement('p');caption.className='preview-caption';caption.textContent=$('#postCaption')?.value.trim()||'Your caption will appear here.';
    frame.append(caption);
  }
  function resetPostEditor(){
    editingPostId=null;rotation=0;previewBlob=null;previewType=null;
    $('#socialEditorTitle').textContent='Create a Social Page post';$('#postSubmitButton').textContent='Publish post';
    $('#cancelPostEdit').classList.add('hidden');$('#socialPostForm').reset();$('#postPublish').checked=true;
    $('#rotationLabel').textContent='0°';if(previewObjectUrl)URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=null;renderEditorPreview();
  }
  async function loadPostForEdit(p){
    editingPostId=p.id;$('#socialEditorTitle').textContent='Edit uploaded story';$('#postSubmitButton').textContent='Save story changes';
    $('#cancelPostEdit').classList.remove('hidden');$('#postCaption').value=p.caption||'';$('#postPublish').checked=!!p.published;
    rotation=p.rotation||0;$('#rotationLabel').textContent=`${rotation}°`;$('#postFit').value=p.fit||'cover';$('#postPosition').value=p.position||'center';
    previewBlob=p.mediaBlob;previewType=p.mediaType;renderEditorPreview();setWorkspace('social');
  }
  function updatePreview(){
    const file=$('#postMedia').files?.[0];
    if(file){previewBlob=file;previewType=file.type.startsWith('video/')?'video':'image';}
    renderEditorPreview();
  }
  $('#postMedia')?.addEventListener('change',updatePreview);$('#postFit')?.addEventListener('change',updatePreview);$('#postPosition')?.addEventListener('change',updatePreview);
  $('#postCaption')?.addEventListener('input',renderEditorPreview);
  $('#rotateLeft')?.addEventListener('click',()=>{rotation=(rotation+270)%360;$('#rotationLabel').textContent=`${rotation}°`;renderEditorPreview();});
  $('#rotateRight')?.addEventListener('click',()=>{rotation=(rotation+90)%360;$('#rotationLabel').textContent=`${rotation}°`;renderEditorPreview();});
  $('#cancelPostEdit')?.addEventListener('click',resetPostEditor);
  $('#socialPostForm')?.addEventListener('submit',async e=>{e.preventDefault();localStorage.setItem('lejwe-social-admin-brief',$('#socialManagementPrompt')?.value||'');const file=$('#postMedia').files?.[0];if(file){previewBlob=file;previewType=file.type.startsWith('video/')?'video':'image';}if(!file&&!editingPostId){postStatus.textContent='Please choose a photograph or video.';return;}let old=editingPostId?(await allPosts()).find(p=>p.id===editingPostId):null;const blob=file||old?.mediaBlob;if(!blob){postStatus.textContent='The original media could not be found. Please choose the file again.';return;}const post={id:editingPostId||`post-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,mediaBlob:blob,mediaType:file?(file.type.startsWith('video/')?'video':'image'):old.mediaType,caption:$('#postCaption').value.trim(),published:$('#postPublish').checked,hidden:old?.hidden||false,rotation,fit:$('#postFit').value,position:$('#postPosition').value,likes:old?.likes||0,createdAt:old?.createdAt||Date.now(),kind:'social'};await savePost(post);postStatus.textContent=post.published?'Post published and now visible on the Social Page.':'Draft saved. It is not visible to website visitors.';resetPostEditor();await renderAdminPosts();await renderPublicPosts();});
  $('#createUserForm')?.addEventListener('submit',e=>{e.preventDefault();localStorage.setItem('lejwe-user-admin-brief',$('#userManagementPrompt')?.value||'');const users=JSON.parse(localStorage.getItem('lejwe-demo-users')||'[]');const permissions=[...document.querySelectorAll('input[name="newPermission"]:checked')].map(x=>x.value);users.push({name:$('#newUserName').value.trim(),email:$('#newUserEmail').value.trim(),role:$('#newUserRole').value,permissions,createdAt:Date.now()});localStorage.setItem('lejwe-demo-users',JSON.stringify(users));$('#managedUserCount').textContent=users.length;$('#userAdminStatus').textContent='Preview account created. Real authentication and user sign-in require Firebase.';e.target.reset();renderUsers();});
  const heroH1=$('.hero h1'), heroEyebrow=$('.hero .eyebrow'), heroIntro=$('.hero .hero-copy');
  function applyHeroVideo(blob){if(!blob||!heroIntro)return;const v=document.createElement('video');v.src=URL.createObjectURL(blob);v.controls=true;v.playsInline=true;v.preload='metadata';v.className='admin-featured-home-video';v.style.cssText='display:block;width:min(100%,620px);max-height:360px;object-fit:contain;border-radius:18px;margin-top:20px;box-shadow:0 12px 32px rgba(20,60,40,.14)';const old=$('#adminFeaturedHeroVideo');if(old)old.remove();v.id='adminFeaturedHeroVideo';heroIntro.after(v);}
  (async()=>{try{const saved=(await allPosts()).find(p=>p.id==='homepage-featured-video');if(saved)applyHeroVideo(saved.mediaBlob);}catch(_){}})();
  function updateHomePreview(){const slogan=$('#homeSlogan').value.trim(), eyebrow=$('#homeEyebrow').value.trim(), intro=$('#homeIntro').value.trim();const p=$('#homeContentPreview');p.replaceChildren();const h=document.createElement('strong');h.textContent=slogan;const q=document.createElement('p');q.textContent=intro;p.append(h,q);}
  function previewAdditionalHomeVideos(files){
    const box=$('#homeAdditionalVideoPreview');if(!box)return;box.replaceChildren();additionalHomeVideoUrls.forEach(u=>URL.revokeObjectURL(u));additionalHomeVideoUrls=[];
    if(!files?.length){box.innerHTML='<p class="fineprint">No additional homepage videos selected.</p>';return;}
    [...files].forEach((file,i)=>{const url=URL.createObjectURL(file);additionalHomeVideoUrls.push(url);const item=document.createElement('div');item.className='home-additional-video-item';const v=document.createElement('video');v.src=url;v.controls=true;v.playsInline=true;v.preload='metadata';const name=document.createElement('span');name.textContent=`${i+1}. ${file.name}`;item.append(v,name);box.append(item);});
  }
  $('#homeVideo')?.addEventListener('change',()=>{
    const file=$('#homeVideo').files?.[0];const box=$('#homeVideoPreview');if(!box)return;box.replaceChildren();
    if(!file){box.textContent='No replacement featured video selected';return;}
    if(homeVideoUrl)URL.revokeObjectURL(homeVideoUrl);homeVideoUrl=URL.createObjectURL(file);
    const v=document.createElement('video');v.src=homeVideoUrl;v.controls=true;v.playsInline=true;v.preload='metadata';v.style.cssText='display:block;width:100%;max-height:280px;aspect-ratio:16/9;object-fit:contain;border-radius:14px';box.append(v);
  });
  $('#homeAdditionalVideos')?.addEventListener('change',e=>previewAdditionalHomeVideos(e.target.files));
  (async()=>{try{const saved=(await allPosts()).filter(p=>p.kind==='homepage-extra');if(saved.length){const box=$('#homeAdditionalVideoPreview');if(box){box.replaceChildren();saved.forEach((p,i)=>{const item=document.createElement('div');item.className='home-additional-video-item';const v=document.createElement('video');const u=URL.createObjectURL(p.mediaBlob);additionalHomeVideoUrls.push(u);v.src=u;v.controls=true;v.playsInline=true;const name=document.createElement('span');name.textContent=`${i+1}. ${p.caption||'Homepage video'}`;item.append(v,name);box.append(item);});}}}catch(_){}})();
  $('#homepageContentForm')?.addEventListener('submit',e=>{e.preventDefault();const slogan=$('#homeSlogan').value.trim(),eyebrow=$('#homeEyebrow').value.trim(),intro=$('#homeIntro').value.trim();localStorage.setItem('lejwe-home-slogan',slogan);localStorage.setItem('lejwe-home-eyebrow',eyebrow);localStorage.setItem('lejwe-home-intro',intro);if(heroH1)heroH1.textContent=slogan;if(heroEyebrow)heroEyebrow.textContent=eyebrow;if(heroIntro)heroIntro.textContent=intro;updateHomePreview();const file=$('#homeVideo').files?.[0];if(file){savePost({id:'homepage-featured-video',kind:'homepage',mediaBlob:file,mediaType:'video',caption:'Homepage featured video',createdAt:Date.now(),published:true,hidden:false,rotation:0,fit:'contain',position:'center'}).then(()=>applyHeroVideo(file));}
    const extras=[...($('#homeAdditionalVideos')?.files||[])];if(extras.length){Promise.all(extras.map((f,i)=>savePost({id:`homepage-extra-${Date.now()}-${i}`,kind:'homepage-extra',mediaBlob:f,mediaType:'video',caption:f.name,createdAt:Date.now()+i,published:true,hidden:false,rotation:0,fit:'contain',position:'center'}))).then(()=>previewAdditionalHomeVideos([]));}
    $('#homeContentStatus').textContent='Homepage slogan and introduction updated in this browser preview. Featured and additional homepage videos are saved in this browser. Shared publishing requires Firebase/storage integration.';});
  $('#adminThemeSelect')?.addEventListener('change',e=>setTheme(e.target.value));
  document.querySelectorAll('.admin-brief-form').forEach(form=>form.addEventListener('submit',e=>{e.preventDefault();const ta=form.querySelector('textarea'),status=form.querySelector('p');const key='lejwe-brief-'+ta.id;localStorage.setItem(key,ta.value);status.textContent='Content brief saved in this browser preview. Apply the requested content changes before publishing.';}));
  const siteDetailsFields=['editOrgName','editPhone','editCell','editFax','editEmail','editAddress','editRegistration','editHistory','editUpdatedDate','editImpactValue0','editImpactLabel0','editImpactValue1','editImpactLabel1','editImpactValue2','editImpactLabel2'];
  function applySiteDetails(data){
    if(!data)return;
    const set=(id,value)=>{const el=document.getElementById(id);if(el&&value!==undefined&&value!==null)el.value=value;};
    siteDetailsFields.forEach(id=>set(id,data[id]??''));
    // Apply administrator-managed impact values and labels to the public blocks.
    for(let i=0;i<3;i++){
      const value=String(data['editImpactValue'+i]??'').trim();
      const label=String(data['editImpactLabel'+i]??'').trim();
      const numberEl=document.querySelector(`[data-impact-value="${i}"]`);
      const labelEl=document.querySelector(`[data-impact-label="${i}"]`);
      if(numberEl&&value!==''){
        const safeValue=Math.max(0,Math.floor(Number(value)||0));
        numberEl.dataset.count=String(safeValue);
        numberEl.textContent=safeValue.toLocaleString('en-ZA');
      }
      if(labelEl&&label)labelEl.textContent=label;
      const duplicate=document.querySelectorAll('.metrics-grid .metric[aria-hidden="true"]')[i];
      if(duplicate){const duplicateNumber=duplicate.querySelector('strong'),duplicateLabel=duplicate.querySelector('span');if(duplicateNumber&&value!=='')duplicateNumber.textContent=Math.max(0,Math.floor(Number(value)||0)).toLocaleString('en-ZA');if(duplicateLabel&&label)duplicateLabel.textContent=label;}
    }
    const contactPanel=document.querySelector('.contact-panel');
    if(contactPanel){
      const lines=[...contactPanel.querySelectorAll('.contact-line')];
      const entries=[['Physical address',data.editAddress],['Telephone',data.editPhone],['Cell',data.editCell],['Fax',data.editFax],['Email',data.editEmail],['Registration',data.editRegistration]];
      entries.forEach(([label,value],i)=>{const line=lines[i];if(!line)return;line.hidden=!String(value||'').trim();const strong=line.querySelector('strong')||document.createElement('strong');strong.textContent=label;line.replaceChildren(strong);if(value){line.append(document.createElement('br'));if(label==='Email'){const a=document.createElement('a');a.href='mailto:'+value;a.textContent=value;line.append(a);}else if(label==='Telephone'||label==='Cell'){const a=document.createElement('a');a.href='tel:'+String(value).replace(/[^+0-9]/g,'');a.textContent=value;line.append(a);}else line.append(document.createTextNode(value));}});
    }
    document.querySelectorAll('a[href^="mailto:"]').forEach(a=>{if(data.editEmail){a.textContent=data.editEmail;a.href='mailto:'+data.editEmail;}else if(a.closest('.contact-panel'))a.closest('.contact-line').hidden=true;});
    if(data.editOrgName){document.querySelectorAll('.contact-panel h3').forEach(el=>el.textContent=data.editOrgName);}
    if(data.editHistory){const card=[...document.querySelectorAll('.doc-card')].find(el=>el.textContent.includes('Our history and journey'));if(card){const para=card.querySelector('p');if(para)para.textContent=data.editHistory;}}
  }
  const siteForm=$('#siteDetailsForm');
  if(siteForm){
    for(let i=0;i<3;i++){
      const publicValue=document.querySelector(`[data-impact-value="${i}"]`)?.textContent?.replace(/[^0-9]/g,'')||['12','114','385'][i];
      const publicLabel=document.querySelector(`[data-impact-label="${i}"]`)?.textContent||['ECD centres supported','Children fed daily','Community beneficiaries'][i];
      const valueField=$('#editImpactValue'+i),labelField=$('#editImpactLabel'+i);
      if(valueField&&!valueField.value)valueField.value=publicValue;
      if(labelField&&!labelField.value)labelField.value=publicLabel;
    }
  }
  if(siteForm){const saved=JSON.parse(localStorage.getItem('lejwe-site-details')||'null');if(saved)applySiteDetails(saved);siteForm.addEventListener('submit',e=>{e.preventDefault();const data={};siteDetailsFields.forEach(id=>data[id]=$('#'+id)?.value.trim()||'');localStorage.setItem('lejwe-site-details',JSON.stringify(data));applySiteDetails(data);$('#siteDetailsStatus').textContent='Site details saved in this browser preview. To publish these updates to every visitor, configure the Foundation Firebase project and deploy the shared content service.';});}
  $('#partnerUploadForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const name=$('#partnerName').value.trim(),file=$('#partnerLogo').files?.[0];
    if(!name||!file){$('#partnerUploadStatus').textContent='Enter the partner name and choose a logo image.';return;}
    if(!file.type.startsWith('image/')){$('#partnerUploadStatus').textContent='Please choose an image file for the partner logo.';return;}
    await savePost({id:`partner-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,kind:'partner',mediaBlob:file,mediaType:'image',caption:name,createdAt:Date.now(),published:true,hidden:false,rotation:0,fit:'contain',position:'center'});
    e.target.reset();$('#partnerUploadStatus').textContent=`${name} added to the Partners section in this browser preview.`;await renderPartnerUploads();
  });
  document.querySelectorAll('[data-clear-field]').forEach(button=>button.addEventListener('click',()=>{
    const field=$('#'+button.dataset.clearField);if(!field)return;field.value='';
    const form=$('#siteDetailsForm');if(form){const data={};siteDetailsFields.forEach(id=>data[id]=$('#'+id)?.value.trim()||'');localStorage.setItem('lejwe-site-details',JSON.stringify(data));applySiteDetails(data);$('#siteDetailsStatus').textContent='Contact detail removed from the public website in this browser preview.';}
  }));
  const loginFormDummy = null;
  loginForm?.addEventListener('submit',e=>{e.preventDefault();const u=$('#adminEmail').value.trim().toLowerCase(),p=$('#adminPassword').value;if(u===DEMO_USERNAME&&p===DEMO_PASSWORD){authMessage.textContent='Preview login successful.';showDashboard();}else authMessage.textContent='Incorrect preview username or password.';});
  $('#adminLogout')?.addEventListener('click',()=>{dashboard?.classList.add('hidden');loginPanel?.classList.remove('hidden');$('#adminPassword').value='';authMessage.textContent='You have signed out of the local preview.';});
  const savedSlogan=localStorage.getItem('lejwe-home-slogan'),savedEyebrow=localStorage.getItem('lejwe-home-eyebrow'),savedIntro=localStorage.getItem('lejwe-home-intro');if(savedSlogan&&$('.hero h1'))$('.hero h1').textContent=savedSlogan;if(savedEyebrow&&$('.hero .eyebrow'))$('.hero .eyebrow').textContent=savedEyebrow;if(savedIntro&&$('.hero .hero-copy'))$('.hero .hero-copy').textContent=savedIntro;
  // Render any existing browser-local posts on initial page load so the Social Page feed is current.
  renderPublicPosts().catch(()=>{socialStatus.textContent='Local preview storage could not be opened in this browser.';});
  renderPartnerUploads().catch(()=>{});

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
  const allowedThemes = new Set(['sage', 'canopy', 'vivid', 'horizon', 'rosewater', 'coastal', 'midnight']);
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
