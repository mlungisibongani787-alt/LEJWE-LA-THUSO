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
    const workspaceMap={home:'homepage',about:'contentmanager',programmes:'contentmanager',impact:'contentmanager',partners:'sitecontent',contact:'contentmanager',donate:'settings'};
    setWorkspace(workspaceMap[page]||'homepage');
    document.querySelectorAll('[data-admin-page]').forEach(b=>b.classList.toggle('active',b.dataset.adminPage===page));
    const site=$('#adminWorkspaceSitecontent'), settings=$('#adminWorkspaceSettings');
    if(workspaceMap[page]==='contentmanager'){window.dispatchEvent(new CustomEvent('lejwe:cms-page',{detail:{page}}));}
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
    let stored=await allPosts();
    for(const seed of [{id:'partner-seed-nebula',name:'Nebula Group',url:'assets/nebula-group-logo.png'},{id:'partner-seed-cashbuild',name:'Cashbuild',url:'assets/cashbuild-logo.png'}]){if(!stored.some(p=>p.id===seed.id)){try{const response=await fetch(seed.url);if(response.ok){const blob=await response.blob();await savePost({id:seed.id,kind:'partner',mediaBlob:blob,mediaType:'image',caption:seed.name,description:'',createdAt:Date.now(),published:true,hidden:false,rotation:0,fit:'contain',position:'center'});}}catch(_){}}}
    stored=await allPosts();grid.querySelectorAll('.partner:not([data-uploaded-partner="true"])').forEach(el=>el.remove());
    const partners=stored.filter(p=>p.kind==='partner'&&p.published&&!p.hidden).sort((a,b)=>(a.displayOrder??a.createdAt)-(b.displayOrder??b.createdAt));
    for(const p of partners){
      const card=document.createElement('article');card.className='partner partner-logo partner-uploaded';card.dataset.uploadedPartner='true';
      const img=document.createElement('img');img.src=URL.createObjectURL(p.mediaBlob);img.alt=`${p.caption} logo`;img.loading='lazy';
      const name=document.createElement('span');name.textContent=p.caption;card.append(img,name);if(p.description){const desc=document.createElement('p');desc.textContent=p.description;card.append(desc);}grid.append(card);
    }
    const adminList=$('#partnerAdminList');if(adminList){adminList.replaceChildren();
      const all=(await allPosts()).filter(p=>p.kind==='partner').sort((a,b)=>(a.displayOrder??a.createdAt)-(b.displayOrder??b.createdAt));
      if(!all.length){adminList.textContent='No partner logos uploaded yet.';return;}
      for(const p of all){const row=document.createElement('article');row.className='admin-managed-post';const title=document.createElement('strong');title.textContent=p.caption;const status=document.createElement('span');status.className='fineprint';status.textContent=p.hidden?'Hidden':'Visible on website';const edit=document.createElement('button');edit.type='button';edit.className='btn btn-outline';edit.textContent='Edit information';edit.addEventListener('click',async()=>{const next=prompt('Partner name',p.caption);if(next===null)return;const description=prompt('Partner description / information',p.description||'');if(description===null)return;p.caption=next.trim();p.description=description.trim();await savePost(p);await renderPartnerUploads();});const replace=document.createElement('button');replace.type='button';replace.className='btn btn-outline';replace.textContent='Replace logo';replace.addEventListener('click',()=>{const input=document.createElement('input');input.type='file';input.accept='image/*';input.onchange=async()=>{const file=input.files?.[0];if(!file)return;if(!file.type.startsWith('image/'))return alert('Choose an image file.');p.mediaBlob=file;await savePost(p);await renderPartnerUploads();};input.click();});const toggle=document.createElement('button');toggle.type='button';toggle.className='btn btn-outline';toggle.textContent=p.hidden?'Show':'Hide';toggle.addEventListener('click',async()=>{p.hidden=!p.hidden;await savePost(p);await renderPartnerUploads();});const del=document.createElement('button');del.type='button';del.className='btn btn-outline';del.textContent='Delete';del.addEventListener('click',async()=>{if(confirm(`Delete ${p.caption} from the Partners section?`)){await removePost(p.id);await renderPartnerUploads();}});const up=document.createElement('button');up.type='button';up.className='btn btn-outline';up.textContent='Move up';up.disabled=all.indexOf(p)===0;up.addEventListener('click',async()=>{const i=all.findIndex(x=>x.id===p.id);if(i<1)return;[all[i-1],all[i]]=[all[i],all[i-1]];for(let n=0;n<all.length;n++){all[n].displayOrder=n;await savePost(all[n]);}await renderPartnerUploads();});const down=document.createElement('button');down.type='button';down.className='btn btn-outline';down.textContent='Move down';down.disabled=all.indexOf(p)===all.length-1;down.addEventListener('click',async()=>{const i=all.findIndex(x=>x.id===p.id);if(i<0||i>=all.length-1)return;[all[i+1],all[i]]=[all[i],all[i+1]];for(let n=0;n<all.length;n++){all[n].displayOrder=n;await savePost(all[n]);}await renderPartnerUploads();});row.append(title,status,edit,replace,up,down,toggle,del);adminList.append(row);}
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
    siteDetailsFields.forEach(id=>{if(Object.prototype.hasOwnProperty.call(data,id))set(id,data[id]);});
    // Apply administrator-managed impact values and labels to the public blocks.
    for(let i=0;i<3;i++){
      if(localStorage.getItem('lejwe-page-content-v1'))continue;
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
    if(data.editAddress){const map=$('.map-panel iframe');const caption=$('.map-caption strong');const link=$('.map-caption a');const query=encodeURIComponent(data.editAddress);if(map)map.src=`https://www.google.com/maps?q=${query}&output=embed`;if(caption)caption.textContent=data.editAddress;if(link)link.href=`https://www.google.com/maps/search/?api=1&query=${query}`;}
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
  $('#partnerContentForm')?.addEventListener('submit',e=>{e.preventDefault();cms.partners={heading:$('#partnerPageHeading').value.trim(),intro:$('#partnerPageIntro').value.trim(),csiHeading:$('#partnerCsiHeading').value.trim(),csiText:$('#partnerCsiText').value.trim()};saveCms();applyCmsPublic();$('#partnerContentStatus').textContent='Partners page content saved in this browser preview.';});
  $('#partnerUploadForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const name=$('#partnerName').value.trim(),file=$('#partnerLogo').files?.[0];
    if(!name||!file){$('#partnerUploadStatus').textContent='Enter the partner name and choose a logo image.';return;}
    if(!file.type.startsWith('image/')){$('#partnerUploadStatus').textContent='Please choose an image file for the partner logo.';return;}
    await savePost({id:`partner-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,kind:'partner',mediaBlob:file,mediaType:'image',caption:name,description:$('#partnerDescription')?.value.trim()||'',createdAt:Date.now(),published:true,hidden:false,rotation:0,fit:'contain',position:'center'});
    e.target.reset();$('#partnerUploadStatus').textContent=`${name} added to the Partners section in this browser preview.`;await renderPartnerUploads();
  });
  document.querySelectorAll('[data-clear-field]').forEach(button=>button.addEventListener('click',()=>{
    const field=$('#'+button.dataset.clearField);if(!field)return;field.value='';
    const form=$('#siteDetailsForm');if(form){const data={};siteDetailsFields.forEach(id=>data[id]=$('#'+id)?.value.trim()||'');localStorage.setItem('lejwe-site-details',JSON.stringify(data));applySiteDetails(data);$('#siteDetailsStatus').textContent='Contact detail removed from the public website in this browser preview.';}
  }));
  // Full page-content manager: repeatable content is stored as structured data, not code edits.
  const cmsKey='lejwe-page-content-v1';
  const defaultCms={
    about:{intro:'Lejwe La Thuso Foundation is a community-driven non-profit organisation focused on community development, youth empowerment and practical skills development. Through training, digital inclusion, mentorship and community partnerships, the Foundation works to expand opportunities and support more sustainable futures. ECD, child nutrition and family support remain important parts of its wider community work.',visionTitle:'Our vision',vision:'To build empowered, healthy, educated, and self-sufficient communities where children and youth are given equal opportunities to thrive and succeed.',visionPoints:[],missionTitle:'Our mission',mission:'To empower young people and strengthen communities through practical skills development, digital learning, mentorship, partnerships and sustainable community programmes, while continuing to support early childhood development, nutrition and vulnerable families.',missionPoints:[],founderName:'Angeline Molete',founderRole:'Founder · Lejwe La Thuso Foundation',values:['Integrity','Compassion','Accountability','Respect','Community Empowerment','Inclusivity','Transparency','Collaboration','Child Protection','Social Justice'],history:'Our story reflects a growing commitment to community development, youth empowerment and practical opportunities. This section will be expanded with the Foundation’s verified history and milestones.'},
    programmesHeading:'Practical support. Lasting community impact.',programmesIntro:'Our programmes put community development and youth empowerment first, supported by practical skills training, ECD and nutrition initiatives.',beneficiariesHeading:'People at the centre',beneficiariesTitle:'Every person matters.',beneficiariesIntro:'Priority is given to individuals and households facing severe social and economic challenges.',beneficiaries:['Vulnerable children','Orphaned children','Unemployed youth','Women & caregivers','Child-headed households'],stakeholdersHeading:'A connected community makes stronger change',stakeholders:['Community leaders','Parents & caregivers','ECD centres','Schools','Volunteers','Government departments','Donor organisations','Local businesses'],
    programmes:[
      {title:'Community development',category:'community',description:'Strengthening families and communities through practical support, local participation and initiatives that build resilience and dignity.',items:['Community outreach and social support','Family strengthening initiatives','Awareness and community campaigns','Partnership-led development activities'],visible:true},
      {title:'Youth empowerment & skills development',category:'youth',description:'Equipping young people with practical, digital and vocational skills, confidence and pathways towards further learning and work.',items:['Digital literacy and computer training','Career guidance, mentorship and placement support','Practical vocational workshops, including mosaic art and upholstery','Bicycle training initiatives','Entrepreneurship, leadership and volunteering'],visible:true},
      {title:'Early Childhood Development',category:'ecd',description:'Strengthening the foundations for lifelong learning across supported ECD centres.',items:['Learning materials and educational resources','Practitioner capacity-building','Safe, child-friendly environments','Caregiver involvement'],visible:true},
      {title:'Feeding & nutrition',category:'feeding',description:'Helping reduce hunger and improve nutrition for vulnerable children and families.',items:['Daily nutritious meals','Community feeding support','Food parcels for vulnerable households','Nutrition awareness and health promotion'],visible:true}
    ],
    impact:[{value:'12',label:'ECD centres supported',visible:true},{value:'114',label:'Children fed daily',visible:true},{value:'385',label:'Community beneficiaries',visible:true}],
    digitalImpact:[{value:'62',label:'Graduates',visible:true},{value:'20',label:'Participants currently training',visible:true},{value:'114',label:'Participants awaiting placement',visible:true}],
    contact:{heading:'Find us in Dobsonville.',intro:'We are based at 2681 Mashao Drive, Dobsonville, Soweto. Use the map below to view the location and plan your visit.'},
    partners:{heading:'Change grows when we work together.',intro:'We welcome collaboration with community organisations, development partners, donors and businesses committed to sustainable community development.',csiHeading:'Corporate Social Investment & sustainability',csiText:'Partners can support programme delivery through funding, employee volunteerism, skills-sharing, fundraising and capacity-building. Donors requesting Section 18A certificates should provide the required details so the foundation can verify eligibility and issue documentation where applicable.'}
  };
  const readCms=()=>{try{const saved=JSON.parse(localStorage.getItem(cmsKey)||'{}');return {...defaultCms,...saved,about:{...defaultCms.about,...(saved.about||{})},contact:{...defaultCms.contact,...(saved.contact||{})},partners:{...defaultCms.partners,...(saved.partners||{})},programmes:Array.isArray(saved.programmes)?saved.programmes:defaultCms.programmes,impact:Array.isArray(saved.impact)?saved.impact:defaultCms.impact,digitalImpact:Array.isArray(saved.digitalImpact)?saved.digitalImpact:defaultCms.digitalImpact};}catch{return structuredClone(defaultCms);}};
  let cms=readCms(), cmsPage='about', cmsEditIndex=-1;
  const saveCms=()=>localStorage.setItem(cmsKey,JSON.stringify(cms));
  const cmsEl=$('#pageCmsEditor');
  const safe=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function field(label,id,value,area=false){return `<label class="field"><span>${safe(label)}</span>${area?`<textarea id="${id}" rows="4">${safe(value)}</textarea>`:`<input id="${id}" value="${safe(value)}">`}</label>`;}
  function cmsStatus(message){const el=$('#cmsStatus');if(el)el.textContent=message;}
  function renderCms(){if(!cmsEl)return;const title={about:'About page',programmes:'Programmes page',impact:'Impact page',contact:'Contact page'}[cmsPage]||'Website page';$('#cmsPageTitle').textContent=`Manage ${title}`;$('#cmsPageDescription').textContent='Add, edit, delete, hide and arrange the content displayed on this page. Changes are saved in this browser preview.';
    if(cmsPage==='about'){const a=cms.about;cmsEl.innerHTML=`<h4>About introduction</h4>${field('Introduction','cmsAboutIntro',a.intro,true)}<div class="admin-two-col"><div><h4>Vision</h4>${field('Heading','cmsVisionTitle',a.visionTitle)}${field('Main text','cmsVision',a.vision,true)}${field('Additional points (one per line)','cmsVisionPoints',(a.visionPoints||[]).join('\n'),true)}</div><div><h4>Mission</h4>${field('Heading','cmsMissionTitle',a.missionTitle)}${field('Main text','cmsMission',a.mission,true)}${field('Additional points (one per line)','cmsMissionPoints',(a.missionPoints||[]).join('\n'),true)}</div></div><hr><h4>Founder and core values</h4><div class="admin-two-col">${field('Founder name','cmsFounderName',a.founderName||'')}${field('Founder role','cmsFounderRole',a.founderRole||'')}${field('Core values (one per line)','cmsValues',(a.values||[]).join('\n'),true)}${field('History and journey text','cmsHistory',a.history||'',true)}</div><button class="btn btn-gold" id="cmsSaveAbout">Save About page</button><p id="cmsStatus" class="fineprint" aria-live="polite"></p>`;
      $('#cmsSaveAbout').onclick=()=>{a.intro=$('#cmsAboutIntro').value;a.visionTitle=$('#cmsVisionTitle').value;a.vision=$('#cmsVision').value;a.visionPoints=$('#cmsVisionPoints').value.split('\n').map(x=>x.trim()).filter(Boolean);a.missionTitle=$('#cmsMissionTitle').value;a.mission=$('#cmsMission').value;a.missionPoints=$('#cmsMissionPoints').value.split('\n').map(x=>x.trim()).filter(Boolean);a.founderName=$('#cmsFounderName').value.trim();a.founderRole=$('#cmsFounderRole').value.trim();a.values=$('#cmsValues').value.split('\n').map(x=>x.trim()).filter(Boolean);a.history=$('#cmsHistory').value.trim();saveCms();applyCmsPublic();cmsStatus('About page saved.');};
    } else if(cmsPage==='programmes'){const rows=cms.programmes.map((p,i)=>`<article class="admin-managed-post programme-admin-card"><div><strong>${i+1}. ${safe(p.title)}</strong><p>${safe(p.description)}</p><span class="fineprint">Category: ${safe(p.category||'general')} · ${p.visible?'Published':'Hidden'}</span><p class="fineprint">${(p.items||[]).length} programme points</p></div><div class="admin-post-actions"><button type="button" class="btn btn-outline" data-cms-edit="${i}">Edit</button><button type="button" class="btn btn-outline" data-cms-first="${i}" ${i===0?'disabled':''}>Move to top</button><button type="button" class="btn btn-outline" data-cms-up="${i}" ${i===0?'disabled':''}>Move up</button><button type="button" class="btn btn-outline" data-cms-down="${i}" ${i===cms.programmes.length-1?'disabled':''}>Move down</button><button type="button" class="btn btn-outline" data-cms-last="${i}" ${i===cms.programmes.length-1?'disabled':''}>Move to bottom</button><button type="button" class="btn btn-outline" data-cms-toggle="${i}">${p.visible?'Hide':'Publish'}</button><button type="button" class="btn btn-outline" data-cms-delete="${i}">Delete</button></div></article>`).join('');
      cmsEl.innerHTML=`<h4>Programmes page introduction</h4>${field('Main programmes heading','cmsProgrammesHeading',cms.programmesHeading||'')}${field('Introduction','cmsProgrammesIntro',cms.programmesIntro||'',true)}<button type="button" class="btn btn-outline" id="cmsSaveProgrammesIntro">Save page heading</button><hr><h4>People and stakeholders</h4>${field('Beneficiaries section eyebrow','cmsBeneficiariesHeading',cms.beneficiariesHeading||'')}${field('Beneficiaries heading','cmsBeneficiariesTitle',cms.beneficiariesTitle||'')}${field('Beneficiaries introduction','cmsBeneficiariesIntro',cms.beneficiariesIntro||'',true)}${field('Beneficiary groups (one per line)','cmsBeneficiaries',(cms.beneficiaries||[]).join('\n'),true)}${field('Stakeholders heading','cmsStakeholdersHeading',cms.stakeholdersHeading||'')}${field('Stakeholder groups (one per line)','cmsStakeholders',(cms.stakeholders||[]).join('\n'),true)}<button type="button" class="btn btn-outline" id="cmsSavePeople">Save people and stakeholders</button><hr><div class="admin-workspace-title"><div><h4>Programme blocks (${cms.programmes.length})</h4><p class="fineprint">There is no fixed limit. Add as many programme cards as the Foundation needs. Each card can have its own title, category, description and bullet points.</p></div></div><div id="cmsProgrammeList" class="admin-post-grid">${rows||'<p>No programmes yet. Add your first programme below.</p>'}</div><hr><h4 id="cmsProgrammeFormTitle">Add a programme block</h4><div class="admin-two-col">${field('Programme title','cmsProgrammeTitle','')}${field('Category (use a short label such as community, youth, ecd, feeding or environment)','cmsProgrammeCategory','community')}${field('Description','cmsProgrammeDescription','',true)}${field('Programme points (one per line; add as many as needed)','cmsProgrammeItems','',true)}</div><button type="button" class="btn btn-gold" id="cmsSaveProgramme">Add programme block</button><button type="button" class="btn btn-outline" id="cmsCancelProgramme" hidden>Cancel edit</button><p id="cmsStatus" class="fineprint" aria-live="polite"></p>`;
      cmsEditIndex=-1;$('#cmsSaveProgrammesIntro').onclick=()=>{cms.programmesHeading=$('#cmsProgrammesHeading').value.trim();cms.programmesIntro=$('#cmsProgrammesIntro').value.trim();saveCms();applyCmsPublic();cmsStatus('Programmes page heading saved.');};$('#cmsSavePeople').onclick=()=>{cms.beneficiariesHeading=$('#cmsBeneficiariesHeading').value.trim();cms.beneficiariesTitle=$('#cmsBeneficiariesTitle').value.trim();cms.beneficiariesIntro=$('#cmsBeneficiariesIntro').value.trim();cms.beneficiaries=$('#cmsBeneficiaries').value.split('\n').map(x=>x.trim()).filter(Boolean);cms.stakeholdersHeading=$('#cmsStakeholdersHeading').value.trim();cms.stakeholders=$('#cmsStakeholders').value.split('\n').map(x=>x.trim()).filter(Boolean);saveCms();applyCmsPublic();cmsStatus('People and stakeholders saved.');};$('#cmsSaveProgramme').onclick=()=>{const item={title:$('#cmsProgrammeTitle').value.trim(),category:($('#cmsProgrammeCategory').value.trim()||'general').toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,''),description:$('#cmsProgrammeDescription').value.trim(),items:$('#cmsProgrammeItems').value.split('\n').map(x=>x.trim()).filter(Boolean),visible:cmsEditIndex>=0?Boolean(cms.programmes[cmsEditIndex]?.visible):true};if(!item.title){cmsStatus('Enter a programme title before saving.');$('#cmsProgrammeTitle').focus();return;}if(cmsEditIndex>=0&&cms.programmes[cmsEditIndex])cms.programmes[cmsEditIndex]=item;else cms.programmes.push(item);cmsEditIndex=-1;saveCms();applyCmsPublic();renderCms();cmsStatus('Programme block saved.');};
      $('#cmsCancelProgramme').onclick=()=>{cmsEditIndex=-1;renderCms();};
      cmsEl.querySelectorAll('[data-cms-edit]').forEach(b=>b.onclick=()=>{const i=+b.dataset.cmsEdit,p=cms.programmes[i];if(!p)return;cmsEditIndex=i;$('#cmsProgrammeTitle').value=p.title||'';$('#cmsProgrammeCategory').value=p.category||'general';$('#cmsProgrammeDescription').value=p.description||'';$('#cmsProgrammeItems').value=(p.items||[]).join('\n');$('#cmsProgrammeFormTitle').textContent='Edit programme block';$('#cmsSaveProgramme').textContent='Save programme changes';$('#cmsCancelProgramme').hidden=false;$('#cmsProgrammeTitle').focus();});
      cmsEl.querySelectorAll('[data-cms-delete]').forEach(b=>b.onclick=()=>{const i=+b.dataset.cmsDelete;if(cms.programmes[i]&&confirm(`Delete the programme “${cms.programmes[i].title}”?`)){cms.programmes.splice(i,1);saveCms();applyCmsPublic();renderCms();cmsStatus('Programme deleted.');}});
      cmsEl.querySelectorAll('[data-cms-toggle]').forEach(b=>b.onclick=()=>{const p=cms.programmes[+b.dataset.cmsToggle];if(!p)return;p.visible=!p.visible;saveCms();applyCmsPublic();renderCms();cmsStatus(p.visible?'Programme published.':'Programme hidden.');});
      cmsEl.querySelectorAll('[data-cms-first],[data-cms-up],[data-cms-down],[data-cms-last]').forEach(b=>b.onclick=()=>{const i=+(b.dataset.cmsFirst??b.dataset.cmsUp??b.dataset.cmsDown??b.dataset.cmsLast);let j=i;if(b.hasAttribute('data-cms-first'))j=0;else if(b.hasAttribute('data-cms-last'))j=cms.programmes.length-1;else if(b.hasAttribute('data-cms-up'))j=i-1;else j=i+1;if(i<0||i>=cms.programmes.length||j<0||j>=cms.programmes.length||i===j)return;const [item]=cms.programmes.splice(i,1);cms.programmes.splice(j,0,item);saveCms();applyCmsPublic();renderCms();cmsStatus('Programme display order updated.');});
    } else if(cmsPage==='impact'){const rows=cms.impact.map((m,i)=>`<article class="admin-managed-post"><div><strong>${safe(m.value)} — ${safe(m.label)}</strong><span class="fineprint">${m.visible?'Visible':'Hidden'}</span></div><div class="admin-post-actions"><button class="btn btn-outline" data-impact-edit="${i}">Edit</button><button class="btn btn-outline" data-impact-up="${i}">Move up</button><button class="btn btn-outline" data-impact-down="${i}">Move down</button><button class="btn btn-outline" data-impact-toggle="${i}">${m.visible?'Hide':'Show'}</button><button class="btn btn-outline" data-impact-delete="${i}">Delete</button></div></article>`).join('');
      const digitalRows=(cms.digitalImpact||[]).map((m,i)=>`<article class="admin-managed-post"><div><strong>${safe(m.value)} — ${safe(m.label)}</strong><span class="fineprint">${m.visible?'Visible':'Hidden'}</span></div><div class="admin-post-actions"><button class="btn btn-outline" data-digital-edit="${i}">Edit</button><button class="btn btn-outline" data-digital-up="${i}">Move up</button><button class="btn btn-outline" data-digital-down="${i}">Move down</button><button class="btn btn-outline" data-digital-toggle="${i}">${m.visible?'Hide':'Show'}</button><button class="btn btn-outline" data-digital-delete="${i}">Delete</button></div></article>`).join('');
      cmsEl.innerHTML=`<h4>Community impact figures</h4><p class="fineprint">Add new impact measures as the Foundation's work grows, and arrange their display order.</p><div class="admin-post-grid">${rows||'<p>No impact figures added.</p>'}</div><hr><h4 id="cmsImpactFormTitle">Add a community impact figure</h4>${field('Number or value','cmsImpactValue','')}${field('Description','cmsImpactLabel','') }<button class="btn btn-gold" id="cmsSaveImpact">Add impact figure</button><button class="btn btn-outline" id="cmsCancelImpact" type="button" hidden>Cancel edit</button><hr><h4>Digital skills impact</h4><div class="admin-post-grid">${digitalRows||'<p>No digital impact figures added.</p>'}</div><h4 id="cmsDigitalFormTitle">Add a digital impact figure</h4>${field('Number or value','cmsDigitalValue','')}${field('Description','cmsDigitalLabel','')}<button class="btn btn-gold" id="cmsSaveDigital">Add digital impact</button><button class="btn btn-outline" id="cmsCancelDigital" type="button" hidden>Cancel edit</button><p id="cmsStatus" class="fineprint" aria-live="polite"></p>`;
      cmsEditIndex=-1;$('#cmsSaveImpact').onclick=()=>{const item={value:$('#cmsImpactValue').value.trim(),label:$('#cmsImpactLabel').value.trim(),visible:true};if(!item.value||!item.label){cmsStatus('Enter both a number and a description.');return;}if(cmsEditIndex>=0)cms.impact[cmsEditIndex]=item;else cms.impact.push(item);cmsEditIndex=-1;saveCms();applyCmsPublic();renderCms();cmsStatus('Impact figure saved.');};$('#cmsCancelImpact').onclick=()=>{cmsEditIndex=-1;renderCms();};
      cmsEl.querySelectorAll('[data-impact-edit]').forEach(b=>b.onclick=()=>{const i=+b.dataset.impactEdit,m=cms.impact[i];cmsEditIndex=i;$('#cmsImpactValue').value=m.value;$('#cmsImpactLabel').value=m.label;$('#cmsImpactFormTitle').textContent='Edit impact figure';$('#cmsSaveImpact').textContent='Save changes';$('#cmsCancelImpact').hidden=false;});
      cmsEl.querySelectorAll('[data-impact-delete]').forEach(b=>b.onclick=()=>{const i=+b.dataset.impactDelete;if(confirm('Delete this impact figure?')){cms.impact.splice(i,1);saveCms();applyCmsPublic();renderCms();}});
      cmsEl.querySelectorAll('[data-impact-toggle]').forEach(b=>b.onclick=()=>{const m=cms.impact[+b.dataset.impactToggle];m.visible=!m.visible;saveCms();applyCmsPublic();renderCms();});cmsEl.querySelectorAll('[data-impact-up],[data-impact-down]').forEach(b=>b.onclick=()=>{const i=+(b.dataset.impactUp??b.dataset.impactDown),j=b.hasAttribute('data-impact-up')?i-1:i+1;if(j<0||j>=cms.impact.length)return;[cms.impact[i],cms.impact[j]]=[cms.impact[j],cms.impact[i]];saveCms();applyCmsPublic();renderCms();});
      let digitalEdit=-1;$('#cmsSaveDigital').onclick=()=>{const item={value:$('#cmsDigitalValue').value.trim(),label:$('#cmsDigitalLabel').value.trim(),visible:true};if(!item.value||!item.label){cmsStatus('Enter both a number and a description.');return;}if(digitalEdit>=0)cms.digitalImpact[digitalEdit]=item;else cms.digitalImpact.push(item);digitalEdit=-1;saveCms();applyCmsPublic();renderCms();cmsStatus('Digital impact saved.');};$('#cmsCancelDigital').onclick=()=>{digitalEdit=-1;renderCms();};cmsEl.querySelectorAll('[data-digital-edit]').forEach(b=>b.onclick=()=>{const i=+b.dataset.digitalEdit,m=cms.digitalImpact[i];digitalEdit=i;$('#cmsDigitalValue').value=m.value;$('#cmsDigitalLabel').value=m.label;$('#cmsDigitalFormTitle').textContent='Edit digital impact';$('#cmsSaveDigital').textContent='Save changes';$('#cmsCancelDigital').hidden=false;});cmsEl.querySelectorAll('[data-digital-delete]').forEach(b=>b.onclick=()=>{const i=+b.dataset.digitalDelete;if(confirm('Delete this digital impact figure?')){cms.digitalImpact.splice(i,1);saveCms();applyCmsPublic();renderCms();}});cmsEl.querySelectorAll('[data-digital-toggle]').forEach(b=>b.onclick=()=>{const m=cms.digitalImpact[+b.dataset.digitalToggle];m.visible=!m.visible;saveCms();applyCmsPublic();renderCms();});cmsEl.querySelectorAll('[data-digital-up],[data-digital-down]').forEach(b=>b.onclick=()=>{const i=+(b.dataset.digitalUp??b.dataset.digitalDown),j=b.hasAttribute('data-digital-up')?i-1:i+1;if(j<0||j>=cms.digitalImpact.length)return;[cms.digitalImpact[i],cms.digitalImpact[j]]=[cms.digitalImpact[j],cms.digitalImpact[i]];saveCms();applyCmsPublic();renderCms();});
    } else if(cmsPage==='contact'){cmsEl.innerHTML=`<h4>Contact page details</h4><p class="fineprint">All details below are editable. Clear a field to remove it from the public page.</p><form id="cmsContactForm" class="admin-two-col">${field('Contact page heading','cmsContactHeading',cms.contact.heading)}${field('Contact page introduction','cmsContactIntro',cms.contact.intro,true)}${['editOrgName','editPhone','editCell','editFax','editEmail','editAddress','editRegistration'].map(id=>{const old=$('#'+id);return field(({editOrgName:'Organisation name',editPhone:'Telephone',editCell:'Cellphone',editFax:'Fax',editEmail:'Email address',editAddress:'Physical address',editRegistration:'Registration details'})[id],`cms_${id}`,old?.value||'');}).join('')}<button class="btn btn-gold" type="submit">Save contact details</button><p id="cmsStatus" class="fineprint" aria-live="polite"></p></form>`;$('#cmsContactForm').onsubmit=e=>{e.preventDefault();const data=JSON.parse(localStorage.getItem('lejwe-site-details')||'{}');['editOrgName','editPhone','editCell','editFax','editEmail','editAddress','editRegistration'].forEach(id=>data[id]=$(`#cms_${id}`).value.trim());cms.contact.heading=$('#cmsContactHeading').value.trim();cms.contact.intro=$('#cmsContactIntro').value.trim();saveCms();localStorage.setItem('lejwe-site-details',JSON.stringify(data));applySiteDetails(data);applyCmsPublic();cmsStatus('Contact details saved.');};
    } else {cmsEl.innerHTML='<p>Select a page to manage its content.</p>';}
  }
  function applyCmsPublic(){
    const a=cms.about;const about=$('#about');if(about){const head=about.querySelector('.section-head');if(head){const p=head.querySelector('p');if(p)p.textContent=a.intro;}const cards=about.querySelectorAll('.statement');if(cards[0]){cards[0].querySelector('h3').textContent=a.visionTitle;cards[0].querySelector('p').textContent=a.vision;let ul=cards[0].querySelector('ul');if(!ul){ul=document.createElement('ul');cards[0].append(ul);}ul.replaceChildren(...a.visionPoints.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));ul.hidden=!a.visionPoints.length;}if(cards[1]){cards[1].querySelector('h3').textContent=a.missionTitle;cards[1].querySelector('p').textContent=a.mission;let ul=cards[1].querySelector('ul');if(!ul){ul=document.createElement('ul');cards[1].append(ul);}ul.replaceChildren(...a.missionPoints.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));ul.hidden=!a.missionPoints.length;}const founder=about.querySelector('.founder');if(founder){const h=founder.querySelector('h3'),p=founder.querySelector('p');if(h)h.textContent=a.founderName||'';if(p)p.textContent=a.founderRole||'';}const historyCard=[...about.querySelectorAll('.doc-card')].find(el=>el.textContent.includes('Our history and journey'));if(historyCard){const p=historyCard.querySelector('p');if(p)p.textContent=a.history||'';}const values=about.querySelector('.values-grid');if(values){values.replaceChildren(...(a.values||[]).map((t,i)=>{const item=document.createElement('div');item.className='value';const icon=document.createElement('i');icon.textContent=['◆','♥','✓','✧','◎','◉','◇','↗','♡','⚖'][i%10];item.append(icon,document.createTextNode(t));return item;}));}}
    const programmeSection=$('#programmes .section-head');if(programmeSection){const h=programmeSection.querySelector('h2'),p=programmeSection.querySelector('p');if(h)h.textContent=cms.programmesHeading||'Practical support. Lasting community impact.';if(p)p.textContent=cms.programmesIntro||'';}const grid=$('.programme-grid');if(grid){grid.replaceChildren();cms.programmes.filter(p=>p.visible).forEach(p=>{const card=document.createElement('article');card.className='programme';card.dataset.category=String(p.category||'general');const h=document.createElement('h3');h.textContent=p.title||'';const desc=document.createElement('p');desc.textContent=p.description||'';const ul=document.createElement('ul');(Array.isArray(p.items)?p.items:[]).forEach(t=>{const li=document.createElement('li');li.textContent=t;ul.append(li);});ul.hidden=!ul.children.length;card.append(h,desc,ul);grid.append(card);});}const filterRow=$('.filter-row');if(filterRow){const labels=new Map([['community','Community development'],['youth','Youth empowerment'],['ecd','ECD support'],['feeding','Feeding']]);const cats=[...new Set(cms.programmes.filter(p=>p.visible).map(p=>String(p.category||'general')))].filter(Boolean);filterRow.replaceChildren();const addFilter=(value,label)=>{const b=document.createElement('button');b.type='button';b.className='filter';b.dataset.filter=value;b.setAttribute('aria-pressed',String(value==='all'));b.textContent=label;filterRow.append(b);};addFilter('all','All programmes');cats.forEach(cat=>addFilter(cat,labels.get(cat)||cat.replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase())));}
    const beneficiarySection=$('#beneficiaries');if(beneficiarySection){const eyebrow=beneficiarySection.querySelector('.section-head .eyebrow'),heading=beneficiarySection.querySelector('.section-head h2'),intro=beneficiarySection.querySelector('.section-head p');if(eyebrow)eyebrow.textContent=cms.beneficiariesHeading||'';if(heading)heading.textContent=cms.beneficiariesTitle||'';if(intro)intro.textContent=cms.beneficiariesIntro||'';const bg=beneficiarySection.querySelector('.beneficiary-grid');if(bg)bg.replaceChildren(...(cms.beneficiaries||[]).map(t=>{const d=document.createElement('div');d.className='beneficiary';d.textContent=t;return d;}));const sh=beneficiarySection.querySelector('.stakeholders');if(sh)sh.replaceChildren(...(cms.stakeholders||[]).map(t=>{const span=document.createElement('span');span.textContent=t;return span;}));const sth=beneficiarySection.querySelector('h3[style]');if(sth)sth.textContent=cms.stakeholdersHeading||'';}const metrics=$('#impact .metrics-grid');if(metrics){metrics.replaceChildren();const visible=cms.impact.filter(m=>m.visible);const repeated=[...visible,...visible];repeated.forEach((m,i)=>{const card=document.createElement('div');card.className='metric';if(i>=visible.length)card.setAttribute('aria-hidden','true');const strong=document.createElement('strong');strong.textContent=m.value;const span=document.createElement('span');span.textContent=m.label;card.append(strong,span);metrics.append(card);});}
    const digitalGrid=$('#digital-impact .metrics-grid');if(digitalGrid){digitalGrid.replaceChildren();const visible=(cms.digitalImpact||[]).filter(m=>m.visible);[...visible,...visible].forEach((m,i)=>{const card=document.createElement('div');card.className='metric';if(i>=visible.length)card.setAttribute('aria-hidden','true');const strong=document.createElement('strong');strong.textContent=m.value;const span=document.createElement('span');span.textContent=m.label;card.append(strong,span);digitalGrid.append(card);});}
    const partnerSection=$('#partners');if(partnerSection){const head=partnerSection.querySelector('.section-head');if(head){const h=head.querySelector('h2'),p=head.querySelector('p');if(h)h.textContent=cms.partners.heading;if(p)p.textContent=cms.partners.intro;}const csi=partnerSection.querySelector('.csi');if(csi){const h=csi.querySelector('h3'),p=csi.querySelector('p');if(h)h.textContent=cms.partners.csiHeading;if(p)p.textContent=cms.partners.csiText;}}
    const contact=cms.contact;if(contact){const h=$('#contact .section-head h2'),p=$('#contact .section-head p');if(h)h.textContent=contact.heading;if(p)p.textContent=contact.intro;}
  }
  window.addEventListener('lejwe:cms-page',e=>{cmsPage=e.detail.page;renderCms();});
  document.querySelectorAll('[data-admin-page="partners"]').forEach(btn=>btn.addEventListener('click',()=>{const p=cms.partners;$('#partnerPageHeading').value=p.heading;$('#partnerPageIntro').value=p.intro;$('#partnerCsiHeading').value=p.csiHeading;$('#partnerCsiText').value=p.csiText;}));
  applyCmsPublic();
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
