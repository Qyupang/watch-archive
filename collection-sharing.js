/* Watch Archive collection sharing add-on */
(function () {
  'use strict';
  const bucket = 'collection-shares';
  const sharePage = new URL('share.html', location.href);
  const escShare = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const publicPath = url => {
    const marker = '/storage/v1/object/public/' + bucket + '/';
    const at = String(url || '').indexOf(marker);
    return at < 0 ? null : decodeURIComponent(url.slice(at + marker.length).split('?')[0]);
  };
  const shareUrl = token => { const u = new URL(sharePage.href); u.searchParams.set('token', token); return u.toString(); };


  async function getExisting(boxId) {
    const {data,error} = await supabaseClient.from('collection_shares').select('*')
      .eq('box_id',boxId).eq('user_id',currentUser.id).maybeSingle();
    if(error) throw error; return data;
  }
  async function getCollectorProfile() {
    const {data,error}=await supabaseClient.from('profiles').select('collector_name,bio,avatar_url,show_collector_name').eq('id',currentUser.id).maybeSingle();
    if(error)throw error;
    return data||{
      collector_name:currentUser.user_metadata?.nickname||currentUser.user_metadata?.full_name||currentUser.email?.split('@')[0]||'WATCH ARCHIVE COLLECTOR',
      show_collector_name:true
    };
  }
  async function syncBoxDetailsToShare(share,box) {
    if(!share||!box)return share;
    const profile=await getCollectorProfile();
    const nextTitle=String(box.name||'My Collection').slice(0,80);
    const nextDescription=String(box.description||'').slice(0,500);
    const nextCollector=String(profile.collector_name||'WATCH ARCHIVE COLLECTOR').slice(0,60);
    const nextShowCollector=profile.show_collector_name!==false;
    const source=share.cover_source||'box';
    let coverFields={};
    if(box.cover_image_path&&source==='box'&&share.cover_source_path!==box.cover_image_path){
      const nextUrl=await uploadPublicCopy(box.cover_image_path,share.token,'cover');
      coverFields={cover_image_url:nextUrl,cover_source:'box',cover_source_path:box.cover_image_path};
    }
    const changed=share.title!==nextTitle||String(share.description||'')!==nextDescription||share.collector_name!==nextCollector||share.show_collector_name!==nextShowCollector||Object.keys(coverFields).length>0;
    if(!changed)return share;
    const {data,error}=await supabaseClient.from('collection_shares').update({
      title:nextTitle,
      description:nextDescription,
      collector_name:nextCollector,
      show_collector_name:nextShowCollector,
      ...coverFields,
      updated_at:new Date().toISOString()
    }).eq('id',share.id).eq('user_id',currentUser.id).select().single();
    if(error)throw error;
    if(coverFields.cover_image_url){
      const oldPath=publicPath(share.cover_image_url);
      if(oldPath)supabaseClient.storage.from(bucket).remove([oldPath]).then(({error:removeError})=>{if(removeError)console.warn('Old shared cover cleanup failed',removeError)});
    }
    return data;
  }
  function makeModal(content) {
    document.getElementById('collectionShareOverlay')?.remove();
    const overlay = document.createElement('div'); overlay.className='overlay'; overlay.id='collectionShareOverlay';
    overlay.innerHTML='<section class="sheet wa-share-sheet" role="dialog" aria-modal="true" aria-labelledby="waShareTitle"><div class="sheettop"><div><div class="eyebrow">WATCH ARCHIVE / SHARE</div><h2 class="title" id="waShareTitle">Share Collection</h2></div><button type="button" class="close" id="waShareClose" aria-label="닫기">×</button></div><div id="waShareContent">'+content+'</div></section>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});
    overlay.querySelector('#waShareClose').addEventListener('click',()=>overlay.remove());
    return overlay;
  }
  async function openCollectionShareModal(boxId,forceEditor=false) {
    if(!currentUser)return toast('로그인 후 이용해줘');
    const box=collectionBoxes.find(x=>x.id===boxId); if(!box)return;
    const overlay=makeModal('<div class="wa-share-loading">공유 설정을 불러오고 있어요…</div>');
    try {
      const existing=await getExisting(boxId);
      if(existing?.is_active&&!forceEditor){
        // The collection is the source of truth: refresh title/note (and its linked hero image)
        // before rendering the existing share preview, while preserving the existing token and watch selection.
        const refreshed=await syncBoxDetailsToShare(existing,box);
        overlay.remove();
        openCollectionSharePreview(refreshed,boxId);
        return;
      }
      const rows=boxItems(boxId).map(item=>({item,watch:boxWatch(item.watch_id)})).filter(x=>x.watch);
      const choices=rows.map(({item,watch})=>{
        const photo=cover(watch);
        const saved=Array.isArray(existing?.watch_items)?existing.watch_items:null;
        const selected=!saved||saved.some(w=>w.box_item_id===item.id||((w.brand||'')===(watch.brand||'')&&(w.model||'')===(watch.model||'')));
        return '<label class="wa-share-watch"><input type="checkbox" name="waShareWatch" value="'+escShare(item.id)+'" '+(selected?'checked':'')+'><span class="wa-share-watch-thumb">'+(photo?'<img src="'+escShare(photo)+'" alt="">':'')+'</span><span><strong>'+escShare((watch.brand||'')+' '+(watch.model||''))+'</strong><small>'+escShare(watch.reference||'')+'</small></span></label>';
      }).join('');
      overlay.querySelector('#waShareContent').innerHTML=
        '<p class="wa-share-intro">공유할 시계를 선택해줘. 구매 가격, 관세, 평가 금액, 구매 사유와 개인 기록은 공개하지 않아.</p>'+
        '<div class="field"><label for="waShareTitleInput">COLLECTION TITLE</label><input id="waShareTitleInput" maxlength="80" value="'+escShare(existing?.title||box.name)+'"></div>'+
        '<div class="field"><label for="waShareDescriptionInput">COLLECTOR’S NOTE</label><textarea id="waShareDescriptionInput" rows="3" maxlength="500">'+escShare(existing?.description??box.description??'')+'</textarea></div>'+
        '<div class="wa-share-section-head"><strong>공개할 시계</strong><span>'+rows.length+' PIECES</span></div><div class="wa-share-watch-list">'+(choices||'<div class="wa-share-empty">이 컬렉션에 등록된 시계가 없습니다.</div>')+'</div>'+
        '<div class="wa-share-section-head"><strong>대표 사진</strong><span>HERO IMAGE</span></div>'+
        '<div class="wa-share-cover-options">'+(existing?.cover_image_url?'<label><input type="radio" name="waShareCover" value="keep" checked><span class="wa-share-cover-thumb"><img src="'+escShare(existing.cover_image_url)+'" alt=""></span><span>현재 공유 대표 사진 유지</span></label>':'')+'<label><input type="radio" name="waShareCover" value="auto" '+(existing?.cover_image_url?'':'checked')+'><span>컬렉션 대표 사진 사용</span></label>'+
        '<label class="wa-share-upload-cover"><span>＋</span><span>공유용 대표 사진 별도 업로드</span><input type="file" id="waShareCoverUpload" accept="image/jpeg,image/png,image/webp"></label></div>'+
        '<div class="wa-share-privacy"><span>↗</span><span><strong>링크를 가진 사람만 열람</strong><small>공개 목록이나 검색 결과에는 노출되지 않아.</small></span></div>'+
        '<button class="action primary wa-share-save" id="waCreateShare" '+(rows.length?'':'disabled')+'>'+(existing?'공유 설정 업데이트':'공유 링크 만들기')+'</button>';
      overlay.querySelector('#waCreateShare').addEventListener('click',()=>saveCollectionShare(boxId));
      if(!existing?.is_active&&!forceEditor){
        // First share: create a sensible default from the collection, then land directly on the share page.
        if(!box.cover_image_path){
          overlay.querySelector('#waShareContent').insertAdjacentHTML('afterbegin','<p class="wa-share-intro">먼저 컬렉션 대표 사진을 등록해줘.</p>');
        } else {
          saveCollectionShare(boxId);
        }
      }
    } catch(error) {
      console.error('Load share settings failed',error);
      overlay.querySelector('#waShareContent').textContent='공유 설정을 불러오지 못했어요: '+(error.message||error);
    }
  }

  function ensureQrScanStyles(){
    if(document.getElementById('waQrScanStyles'))return;
    const style=document.createElement('style');style.id='waQrScanStyles';
    style.textContent=[
      '.wa-qr-panel{margin:26px 0 18px;padding:18px 0 4px;border-top:1px solid var(--line,rgba(23,24,26,.14));color:var(--ink,#171717)}',
      '.wa-qr-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px;font-size:10px;letter-spacing:.12em;color:var(--muted,#77736b)}',
      '.wa-qr-status{font-size:11px;letter-spacing:0;text-align:right}',
      '.wa-qr-viewfinder{position:relative;width:min(100%,300px);height:220px;margin:0 auto;border-radius:18px;overflow:hidden;touch-action:none;cursor:grab;background:var(--paper,#f5f3ee);outline:none}',
      '.wa-qr-viewfinder:active{cursor:grabbing}.wa-qr-viewfinder:focus-visible{outline:2px solid var(--ink,#171717);outline-offset:3px}',
      '.wa-qr-viewfinder canvas{position:absolute;inset:0;display:block}',
      '.wa-qr-link{position:absolute;left:50%;top:50%;width:min(220px,calc(100% - 24px));height:44px;margin:-22px 0 0 -110px;border-radius:999px;background:var(--wa-qr-pill,rgba(23,24,26,.08));display:flex;align-items:center;padding:0 7px 0 12px;gap:8px;opacity:0;clip-path:inset(0 50% 0 50% round 999px);pointer-events:none;will-change:clip-path,opacity}',
      '.wa-qr-check{width:20px;height:20px;flex:none;border-radius:50%;background:#27834b;color:#fff;display:grid;place-items:center;will-change:transform}.wa-qr-check svg{width:12px;height:12px}',
      '.wa-qr-url{flex:1;min-width:0;font-size:12px;font-weight:500;color:var(--wa-qr-ink,#171717);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.wa-qr-open{width:30px;height:30px;flex:none;display:grid;place-items:center;padding:0;border:0;border-radius:999px;background:var(--wa-qr-ink,#171717);color:var(--wa-qr-paper,#f5f3ee);cursor:pointer}.wa-qr-open svg{width:15px;height:15px}',
      '.wa-qr-caption{margin:10px 0 0;text-align:center;font-size:11px;line-height:1.6;color:var(--muted,#77736b)}',
      '#waQrScan{--wa-qr-ink:var(--ink,#171717);--wa-qr-paper:var(--paper,#f5f3ee);--wa-qr-pill:rgba(23,24,26,.08)}',
      '.dark #waQrScan{--wa-qr-ink:var(--ink,#f5f3ee);--wa-qr-paper:var(--paper,#171614);--wa-qr-pill:rgba(245,243,238,.1)}'
    ].join('');
    document.head.appendChild(style);
  }
  function mountShareQrScan(overlay,share){
    ensureQrScanStyles();
    const root=overlay.querySelector('#waQrScan');if(!root)return;
    const vf=root.querySelector('.wa-qr-viewfinder'),canvas=vf.querySelector('canvas'),ctx=canvas.getContext('2d');
    const status=root.querySelector('.wa-qr-status'),link=root.querySelector('.wa-qr-link');
    const targetUrl=shareUrl(share.token),parsed=new URL(targetUrl);
    root.querySelector('.wa-qr-url').textContent=(parsed.host+parsed.pathname).slice(0,30);
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const springs=[];
    const spring=(x,k,c)=>{const s={x,v:0,t:x,k,c:reduce?2*Math.sqrt(k):c};springs.push(s);return s};
    const tune=(s,k,c)=>{s.k=k;s.c=reduce?2*Math.sqrt(k):c};
    const step=(s,dt)=>{const a=-s.k*(s.x-s.t)-s.c*s.v;s.v+=a*dt;s.x+=s.v*dt};
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const N=21,P=4.4,MS=3.6,HALF=N*P/2,QR_WIDTH=110;
    const QX=spring(-30,110,15),QY=spring(-20,110,15);
    const BX=spring(0,190,19),BY=spring(0,190,19),BW=spring(HALF+26,240,20),BH=spring(HALF+26,240,20);
    const BO=spring(.6,420,32),BK=spring(1,520,16),rows=Array.from({length:N},()=>spring(0,170,21));
    const PILL=spring(0,230,24),CHECK=spring(0,520,16);
    let width=0,height=0,clock=0,state='search',since=0,lastMove=-9,userUntil=0,drag=null,raf=0,last=performance.now(),timers=[];
    const idle=()=>clock>=userUntil,touch=()=>{userUntil=clock+7};
    const after=(time,fn)=>timers.push({time,fn});
    const setState=s=>{state=s;since=clock};
    const measure=()=>{width=vf.clientWidth;height=vf.clientHeight;const dpr=Math.min(2,devicePixelRatio||1);canvas.width=width*dpr;canvas.height=height*dpr;canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0)};
    const modules=[];let seed=11;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    const finder=(r,c,top,left)=>{const y=r-top,x=c-left;if(x<0||y<0||x>6||y>6)return null;return x===0||x===6||y===0||y===6||(x>=2&&x<=4&&y>=2&&y<=4)};
    for(let r=0;r<N;r++)for(let c=0;c<N;c++){
      const f=finder(r,c,0,0)??finder(r,c,0,14)??finder(r,c,14,0);
      let on;if(f!==null)on=f;else if((r<8&&c<8)||(r<8&&c>12)||(r>12&&c<8))on=false;else if(r===6)on=c%2===0;else if(c===6)on=r%2===0;else on=random()<.5;
      if(on)modules.push({r,c,j:random()});
    }
    const limX=()=>Math.max(0,width/2-HALF-10),limY=()=>Math.max(0,height/2-HALF-10);
    const collapse=()=>{setState('collapse');rows.forEach((s,r)=>after(reduce?0:r*.03,()=>s.t=1));after(reduce?0:.42,()=>{PILL.t=1;status.textContent='공유 링크를 찾았어요'});after(reduce?0:.85,()=>{setState('done');CHECK.t=1;link.style.pointerEvents='auto'})};
    const lock=()=>{if(state!=='search')return;setState('lock');status.textContent='코드를 읽고 있어요';BO.t=1;BK.x=1.18;BK.v=0;after(reduce?0:.45,collapse)};
    const rescan=()=>{if(state!=='done')return;setState('expand');status.textContent='QR 코드를 찾고 있어요';PILL.t=0;CHECK.t=0;link.style.pointerEvents='none';rows.forEach((s,r)=>after(reduce?0:.12+(N-1-r)*.022,()=>s.t=0));after(reduce?0:.75,()=>{setState('search');BO.t=.6;if(idle()){QX.t=34;QY.t=22}})};
    const rubber=(v,lim)=>{const a=Math.abs(v);if(a<=lim)return v;const over=a-lim;return Math.sign(v)*(lim+24*(1-1/(over/24*.6+1)))};
    vf.addEventListener('pointerdown',e=>{if(e.target.closest('.wa-qr-open'))return;touch();if(state==='done'){rescan();return}if(state!=='search')return;vf.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,qx:QX.t,qy:QY.t};tune(QX,900,50);tune(QY,900,50)});
    vf.addEventListener('pointermove',e=>{if(!drag)return;touch();QX.t=rubber(drag.qx+e.clientX-drag.x,limX());QY.t=rubber(drag.qy+e.clientY-drag.y,limY());lastMove=clock});
    const endDrag=()=>{if(!drag)return;drag=null;QX.t=clamp(QX.t,-limX(),limX());QY.t=clamp(QY.t,-limY(),limY());tune(QX,110,15);tune(QY,110,15)};
    vf.addEventListener('pointerup',endDrag);vf.addEventListener('pointercancel',endDrag);
    vf.addEventListener('keydown',e=>{const move={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];if(move&&state==='search'){e.preventDefault();touch();QX.t=clamp(QX.t+move[0],-limX(),limX());QY.t=clamp(QY.t+move[1],-limY(),limY());lastMove=clock}if(e.key==='Enter'){e.preventDefault();touch();state==='done'?rescan():lock()}if(e.key==='Escape'){touch();rescan()}});
    root.querySelector('.wa-qr-open').addEventListener('click',e=>{e.stopPropagation();window.open(targetUrl,'_blank','noopener')});
    const frame=dt=>{
      clock+=dt;for(let i=timers.length-1;i>=0;i--){timers[i].time-=dt;if(timers[i].time<=0)timers.splice(i,1)[0].fn()}
      for(let n=0;n<4;n++)springs.forEach(s=>step(s,dt/4));
      const elapsed=clock-since,demo=idle()&&!reduce;
      if(state==='search'){const speed=Math.hypot(QX.v,QY.v);if(demo){if(elapsed<2.2){QX.t=Math.sin(clock*1.1)*limX()*.8;QY.t=Math.sin(clock*.83+1.2)*limY()*.7}else{QX.t=0;QY.t=0;if(speed<5&&elapsed>2.9)lock()}}else if(!drag&&clock-lastMove>.5&&speed<5&&elapsed>.4)lock();BX.t=QX.x;BY.t=QY.x;const breathe=reduce?0:Math.sin(clock*3)*2;BW.t=BH.t=HALF+20+breathe}
      else if(state==='lock'){BX.t=QX.x;BY.t=QY.x;BW.t=BH.t=HALF+7}
      else if(state==='collapse'||state==='done'){BX.t=0;BY.t=0;BW.t=QR_WIDTH-1;BH.t=30;if(state==='done'||elapsed>.5)BO.t=0}
      else if(state==='expand'){BX.t=QX.x;BY.t=QY.x;BW.t=BH.t=HALF+16}
      if(demo&&state==='done'&&elapsed>2.8)rescan();
    };
    const render=()=>{
      ctx.clearRect(0,0,width,height);const ox=width/2,oy=height/2,qx=ox+QX.x,qy=oy+QY.x;
      ctx.fillStyle=getComputedStyle(root).getPropertyValue('--wa-qr-ink').trim()||'#171717';
      for(const m of modules){const p=clamp(rows[m.r].x,0,1.05),hx=qx+(m.c-(N-1)/2)*P,hy=qy+(m.r-(N-1)/2)*P,tx=ox+(m.c-(N-1)/2)/((N-1)/2)*(QR_WIDTH-22),ty=oy+(m.j-.5)*10*(1-p),x=hx+(tx-hx)*p,y=hy+(ty-hy)*p,size=MS*(1-.45*clamp(p,0,1)),alpha=1-clamp((p-.72)/.28,0,1);if(alpha<=0)continue;ctx.globalAlpha=alpha;ctx.fillRect(x-size/2,y-size/2,size,size)}
      const opacity=clamp(BO.x,0,1);if(opacity>.01){const k=BK.x,bx=ox+BX.x,by=oy+BY.x,w=BW.x*k,h=BH.x*k,L=15;ctx.globalAlpha=opacity;ctx.strokeStyle=getComputedStyle(root).getPropertyValue('--wa-qr-ink').trim()||'#171717';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([sx,sy])=>{const x=bx+sx*w,y=by+sy*h;ctx.moveTo(x,y-sy*L);ctx.lineTo(x,y);ctx.lineTo(x-sx*L,y)});ctx.stroke()}
      ctx.globalAlpha=1;const pill=clamp(PILL.x,0,1),inset=((1-pill)*50).toFixed(2);link.style.clipPath='inset(0 '+inset+'% 0 '+inset+'% round 999px)';link.style.opacity=clamp(pill*3,0,1).toFixed(3);root.querySelector('.wa-qr-check').style.transform='scale('+clamp(CHECK.x,0,1.3).toFixed(3)+')';
    };
    const loop=now=>{if(!root.isConnected)return;const dt=Math.min((now-last)/1000,1/30);last=now;frame(dt);render();raf=requestAnimationFrame(loop)};
    measure();const resize=()=>measure();window.addEventListener('resize',resize);
    const observer=new MutationObserver(()=>{if(!root.isConnected){cancelAnimationFrame(raf);window.removeEventListener('resize',resize);observer.disconnect()}});
    observer.observe(document.body,{childList:true,subtree:true});status.textContent='QR 코드를 찾고 있어요';link.style.pointerEvents='none';raf=requestAnimationFrame(loop);
  }

  function openCollectionSharePreview(share,boxId) {
    const overlay=makeModal('<div class="wa-share-loading">이미지 미리보기를 준비하고 있어요…</div>');
    overlay.classList.add('wa-share-preview-overlay');
    const options={template:'editorial',nickname:share.show_collector_name!==false,details:true,note:true,count:false};
    const previewMarkup=
      '<div class="wa-preview-user"><span class="wa-preview-avatar">Q</span><span><strong>WATCH ARCHIVE</strong><small>COLLECTION PREVIEW</small></span><button type="button" class="wa-preview-edit" id="waEditShare">편집</button></div>'+
      '<div class="wa-preview-stage"><img id="waPreviewImage" alt="컬렉션 이미지 카드 미리보기"><div class="wa-preview-loading">카드를 렌더링하고 있어요…</div></div>'+
      '<div class="wa-preview-dots" aria-label="템플릿 선택"><button class="is-active" data-template="editorial" aria-label="Editorial 템플릿">01</button><button data-template="gallery" aria-label="Gallery 템플릿">02</button><button data-template="story" aria-label="Story 템플릿">03</button></div>'+
      '<section class="wa-preview-information" aria-labelledby="waPreviewInformationTitle">'+
      '<div class="wa-preview-section-head"><strong id="waPreviewInformationTitle">SHOW ON COVER</strong><span>이미지에 표시할 정보</span></div>'+
      '<div class="wa-preview-toggles">'+
      '<label><input type="checkbox" data-option="nickname" '+(options.nickname?'checked':'')+'><span>컬렉터 이름</span></label>'+
      '<label><input type="checkbox" data-option="note" checked><span>컬렉션 소개</span></label></div></section>'+
      '<div class="wa-preview-actions">'+
      '<button type="button" id="waSaveImage"><span aria-hidden="true">↓</span><strong>Save image</strong></button>'+
      '<button type="button" id="waNativeShare"><span aria-hidden="true">↗</span><strong>Share</strong></button></div>'+
      '<section class="wa-qr-panel" id="waQrScan" aria-label="컬렉션 공유 QR 스캔">'+
      '<div class="wa-qr-heading"><span>WATCH ARCHIVE / QR LINK</span><span class="wa-qr-status" aria-live="polite">QR 코드를 찾고 있어요</span></div>'+
      '<div class="wa-qr-viewfinder" tabindex="0" role="application" aria-label="QR 코드 스캔 애니메이션. 드래그하거나 방향키로 조준하고 Enter로 읽을 수 있습니다.">'+
      '<canvas aria-hidden="true"></canvas><div class="wa-qr-link"><span class="wa-qr-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="wa-qr-url"></span><button type="button" class="wa-qr-open" aria-label="공유 컬렉션 열기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 16L16 8"/><path d="M9.5 8H16v6.5"/></svg></button></div></div>'+
      '<p class="wa-qr-caption">스캔 모션이 완료되면 링크를 열어 공개 컬렉션을 확인할 수 있어요.</p></section>'+
      '<button type="button" class="wa-preview-disable" id="waDisableShare">컬렉션 공유 중단</button>';
    overlay.querySelector('#waShareContent').innerHTML=previewMarkup;
    let currentBlob=null,currentUrl=null;
    const image=overlay.querySelector('#waPreviewImage');
    const render=async()=>{
      overlay.querySelectorAll('[data-template]').forEach(b=>b.classList.toggle('is-active',b.dataset.template===options.template));
      const blob=await renderCollectionCardBlob(share,options);
      currentBlob=blob;
      if(currentUrl)URL.revokeObjectURL(currentUrl);
      currentUrl=URL.createObjectURL(blob);image.src=currentUrl;
      overlay.querySelector('.wa-preview-loading').style.display='none';
    };
    overlay.querySelectorAll('[data-template]').forEach(button=>button.addEventListener('click',()=>{options.template=button.dataset.template;render()}));
    overlay.querySelectorAll('[data-option]').forEach(input=>input.addEventListener('change',()=>{options[input.dataset.option]=input.checked;render()}));
    overlay.querySelector('#waSaveImage').addEventListener('click',async()=>{
      if(!currentBlob)return;
      const url=URL.createObjectURL(currentBlob),a=document.createElement('a');
      a.href=url;a.download='watch-archive-'+options.template+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
    });
    overlay.querySelector('#waNativeShare').addEventListener('click',async()=>{
      if(!currentBlob)return;
      const file=new File([currentBlob],'watch-archive-collection.png',{type:'image/png'});
      try{
        if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]})))await navigator.share({title:share.title,text:'My collection on WATCH ARCHIVE',url:shareUrl(share.token),files:[file]});
        else await copyShareLink(shareUrl(share.token));
      }catch(error){if(error.name!=='AbortError')toast('공유를 실행하지 못했어요')}
    });
    overlay.querySelector('#waEditShare').addEventListener('click',()=>openShareEditor(boxId));
    overlay.querySelector('#waDisableShare').addEventListener('click',()=>disableCollectionShare(boxId));
    mountShareQrScan(overlay,share);
    render().catch(error=>{console.error(error);overlay.querySelector('.wa-preview-loading').textContent='이미지 미리보기를 만들지 못했어요.'});
  }

  async function openShareEditor(boxId) {
    const overlay=document.getElementById('collectionShareOverlay');
    if(overlay)overlay.remove();
    await openCollectionShareModal(boxId,true);
  }

  async function renderCollectionCardBlob(share,options) {
    const items=Array.isArray(share?.watch_items)?share.watch_items:[];
    const template=options.template||'editorial';
    const width=1080,height=template==='story'?1920:1280,margin=68;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    const dark=template==='gallery',bg=dark?'#171614':'#f5f3ee',ink=dark?'#f5f3ee':'#171717',muted=dark?'#aaa59b':'#77736b',line=dark?'#49453f':'#d9d5cc';
    ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
    const hero=await loadCanvasImage(share.cover_image_url);
    if(template==='editorial'||template==='story'){
      // Full-bleed editorial: the photograph fills the entire card, with all copy layered over it.
      const heroH=height;
      if(hero){
        const scale=Math.max(width/hero.width,heroH/hero.height),sw=width/scale,sh=heroH/scale;
        ctx.save();ctx.beginPath();ctx.rect(0,0,width,heroH);ctx.clip();
        ctx.drawImage(hero,(hero.width-sw)/2,(hero.height-sh)/2,sw,sh,0,0,width,heroH);ctx.restore();
      } else {ctx.fillStyle='#d8d0c4';ctx.fillRect(0,0,width,heroH)}
      const gradient=ctx.createLinearGradient(0,0,0,heroH);
      gradient.addColorStop(0,'rgba(0,0,0,.38)');
      gradient.addColorStop(.38,'rgba(0,0,0,0)');
      gradient.addColorStop(.62,'rgba(0,0,0,.05)');
      gradient.addColorStop(1,'rgba(0,0,0,.76)');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,width,heroH);
      ctx.fillStyle='#fff';ctx.font='600 25px Arial';
      ctx.fillText('WATCH ARCHIVE',margin,template==='story'?100:86);
      ctx.fillStyle='rgba(255,255,255,.8)';ctx.font='16px Arial';ctx.textAlign='right';
      ctx.fillText('A PERSONAL WATCH ARCHIVE',width-margin,template==='story'?100:86);ctx.textAlign='left';
      const title=String(share.title||'My Collection').slice(0,34);
      const titleFont=template==='story'?76:70;
      ctx.fillStyle='#fff';ctx.font=titleFont+'px Georgia';
      const titleY=heroH-(template==='story'?310:250);
      ctx.fillText(title,margin,titleY,width-margin*2);
      let metaY=titleY+52;
      if(options.nickname){
        const collector=share.collector_name||'WATCH ARCHIVE COLLECTOR';
        ctx.fillStyle='rgba(255,255,255,.9)';ctx.font='21px Arial';
        ctx.fillText('CURATED BY '+String(collector).toUpperCase().slice(0,38),margin,metaY);metaY+=38;
      }
      if(options.count){
        ctx.fillStyle='rgba(255,255,255,.84)';ctx.font='18px Arial';
        ctx.fillText(String(items.length).padStart(2,'0')+' TIMEPIECES',margin,metaY);metaY+=34;
      }
      if(options.note&&share.description){
        ctx.fillStyle='rgba(255,255,255,.86)';ctx.font='19px Georgia';
        ctx.fillText(String(share.description).replace(/\s+/g,' ').slice(0,100),margin,metaY,width-margin*2);
      }
      ctx.fillStyle='rgba(255,255,255,.88)';ctx.font='600 17px Arial';
      ctx.fillText('WATCH ARCHIVE',margin,heroH-30);
    } else {
      ctx.fillStyle=ink;ctx.font='600 25px Arial';ctx.fillText('WATCH ARCHIVE',margin,86);
      ctx.fillStyle=muted;ctx.font='16px Arial';ctx.textAlign='right';ctx.fillText('A PERSONAL WATCH ARCHIVE',width-margin,86);ctx.textAlign='left';
      ctx.strokeStyle=line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(margin,120);ctx.lineTo(width-margin,120);ctx.stroke();
      if(hero){const scale=Math.max((width-margin*2)/hero.width,330/hero.height),sw=(width-margin*2)/scale,sh=330/scale;ctx.save();ctx.beginPath();ctx.rect(margin,145,width-margin*2,330);ctx.clip();ctx.drawImage(hero,(hero.width-sw)/2,(hero.height-sh)/2,sw,sh,margin,145,width-margin*2,330);ctx.restore()}
      ctx.fillStyle=ink;ctx.font='58px Georgia';ctx.fillText(String(share.title||'My Collection').slice(0,30),margin,550,width-margin*2);
      let y=595;
      if(options.nickname){ctx.fillStyle=muted;ctx.font='19px Arial';ctx.fillText('CURATED BY '+String(share.collector_name||'WATCH ARCHIVE COLLECTOR').toUpperCase().slice(0,38),margin,y);y+=32}
      if(options.note&&share.description){ctx.fillStyle=muted;ctx.font='18px Georgia';ctx.fillText(String(share.description).slice(0,90),margin,y,width-margin*2);y+=44}
      if(options.count){ctx.fillStyle=muted;ctx.font='16px Arial';ctx.fillText(String(items.length).padStart(2,'0')+' TIMEPIECES',margin,y);y+=28}
      const gap=20,tileW=(width-margin*2-gap)/2,imageH=190,startY=Math.max(700,y+18);
      for(let i=0;i<Math.min(items.length,4);i++){
        const w=items[i],x=margin+(i%2)*(tileW+gap),top=startY+Math.floor(i/2)*270,photo=await loadCanvasImage(w.image_url);
        if(top+imageH+70>height-90)break;
        ctx.fillStyle='#302d29';ctx.fillRect(x,top,tileW,imageH);
        if(photo){const scale=Math.max(tileW/photo.width,imageH/photo.height),sw=tileW/scale,sh=imageH/scale;ctx.save();ctx.beginPath();ctx.rect(x,top,tileW,imageH);ctx.clip();ctx.drawImage(photo,(photo.width-sw)/2,(photo.height-sh)/2,sw,sh,x,top,tileW,imageH);ctx.restore()}
        ctx.fillStyle=muted;ctx.font='15px Arial';ctx.fillText(String(w.brand||'').toUpperCase().slice(0,28),x,top+imageH+25);
        ctx.fillStyle=ink;ctx.font='24px Georgia';ctx.fillText(String(w.model||'').slice(0,25),x,top+imageH+56,tileW);
      }
      ctx.strokeStyle=line;ctx.beginPath();ctx.moveTo(margin,height-70);ctx.lineTo(width-margin,height-70);ctx.stroke();
      ctx.fillStyle=muted;ctx.font='15px Arial';ctx.fillText('A PERSONAL ARCHIVE OF TIMEPIECES',margin,height-38);
    }
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('이미지 생성 실패')),'image/png'));
  }
  async function copyShareLink(link) {
    try { await navigator.clipboard.writeText(link); toast('공유 링크를 복사했어요'); }
    catch (_) { const input=document.getElementById('waShareLink'); if(input){input.select();document.execCommand('copy');toast('공유 링크를 복사했어요')} }
  }
  async function uploadPublicCopy(sourcePath,token,label) {
    if(!sourcePath)return '';
    const {data:blob,error:downloadError}=await supabaseClient.storage.from('watch-photos').download(sourcePath);
    if(downloadError)throw downloadError;
    const mime=blob.type||'image/jpeg',ext=mime.includes('png')?'png':mime.includes('webp')?'webp':'jpg';
    const path=currentUser.id+'/'+token+'/'+label+'-'+crypto.randomUUID()+'.'+ext;
    const {error}=await supabaseClient.storage.from(bucket).upload(path,blob,{contentType:mime,cacheControl:'31536000',upsert:false});
    if(error)throw error;
    return supabaseClient.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }
  async function saveCollectionShare(boxId) {
    const overlay=document.getElementById('collectionShareOverlay'),box=collectionBoxes.find(x=>x.id===boxId);
    if(!overlay||!box)return;
    const button=overlay.querySelector('#waCreateShare');
    const title=overlay.querySelector('#waShareTitleInput')?.value.trim();
    const description=overlay.querySelector('#waShareDescriptionInput')?.value.trim()||'';
    const ids=[...overlay.querySelectorAll('input[name="waShareWatch"]:checked')].map(x=>x.value);
    const coverChoice=overlay.querySelector('input[name="waShareCover"]:checked')?.value||'auto';
    const coverFile=overlay.querySelector('#waShareCoverUpload')?.files?.[0]||null;
    if(!title)return toast('컬렉션 이름을 입력해줘');
    if(!ids.length)return toast('공개할 시계를 한 개 이상 선택해줘');
    button.disabled=true;button.textContent='공유 페이지를 준비하고 있어요…';
    try {
      const old=await getExisting(boxId),token=old?.token||crypto.randomUUID();
      const oldUrls=[old?.cover_image_url,...(old?.watch_items||[]).map(x=>x.image_url)].filter(Boolean);
      const selected=boxItems(boxId).filter(item=>ids.includes(item.id)).map(item=>({item,watch:boxWatch(item.watch_id)})).filter(x=>x.watch);
      const publicWatches=[];
      for(let i=0;i<selected.length;i++){
        const {item,watch}=selected[i],photo=(watch.photos||[]).find(p=>p.cover)||(watch.photos||[])[0];
        const imageUrl=photo?.path?await uploadPublicCopy(photo.path,token,'watch-'+String(i+1).padStart(2,'0')):'';
        publicWatches.push({box_item_id:item.id,brand:String(watch.brand||''),model:String(watch.model||''),reference:String(watch.reference||''),size:String(watch.size||''),movement:String(watch.movement||''),role_note:String(item.role_note||''),image_url:imageUrl});
      }
      let coverUrl='';
      if(coverFile){
        const mime=coverFile.type||'image/jpeg',ext=mime.includes('png')?'png':mime.includes('webp')?'webp':'jpg';
        const path=currentUser.id+'/'+token+'/hero-'+crypto.randomUUID()+'.'+ext;
        const {error:uploadError}=await supabaseClient.storage.from(bucket).upload(path,coverFile,{contentType:mime,cacheControl:'31536000',upsert:false});
        if(uploadError)throw uploadError;
        coverUrl=supabaseClient.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      } else if(coverChoice==='auto'&&box.cover_image_path)coverUrl=await uploadPublicCopy(box.cover_image_path,token,'cover');
      else if(coverChoice==='keep')coverUrl=old?.cover_image_url||'';
      if(!coverUrl)throw new Error('컬렉션 대표 사진을 먼저 등록하거나 공유용 대표 사진을 업로드해줘.');
      const profile=await getCollectorProfile();
      const collectorName=profile.collector_name||'WATCH ARCHIVE COLLECTOR';
      const coverSource=coverChoice==='keep'?(old?.cover_source||'upload'):coverFile?'upload':'box';
      const coverSourcePath=coverChoice==='keep'?(old?.cover_source_path||null):coverFile?null:box.cover_image_path||null;
      const payload={user_id:currentUser.id,box_id:boxId,token,title:title.slice(0,80),description:description.slice(0,500),collector_name:String(collectorName).slice(0,60),show_collector_name:profile.show_collector_name!==false,cover_image_url:coverUrl,cover_source:coverSource,cover_source_path:coverSourcePath,watch_items:publicWatches,is_active:true,updated_at:new Date().toISOString()};
      let result;
      if(old?.id)result=await supabaseClient.from('collection_shares').update(payload).eq('id',old.id).eq('user_id',currentUser.id).select().single();
      else result=await supabaseClient.from('collection_shares').insert(payload).select().single();
      if(result.error)throw result.error;
      oldUrls.filter(url=>!(coverChoice==='keep'&&url===(old?.cover_image_url||overlay.dataset.existingCoverUrl))).forEach(url=>{const path=publicPath(url);if(path)supabaseClient.storage.from(bucket).remove([path]).then(({error})=>{if(error)console.warn('Share image cleanup failed',error)})});
      toast('컬렉션 공유 링크를 만들었어요');
      openCollectionSharePreview(result.data,boxId);
    } catch(error) {
      console.error('Create share failed',error);toast('공유 페이지 생성 실패: '+(error.message||error));
      button.disabled=false;button.textContent='다시 시도';
    }
  }
  function showDisableShareConfirm(boxId) {
    document.getElementById('waDisableShareConfirm')?.remove();
    const parent=document.getElementById('collectionShareOverlay');
    if(!parent)return;
    const confirmLayer=document.createElement('div');
    confirmLayer.id='waDisableShareConfirm';
    confirmLayer.className='wa-confirm-backdrop';
    confirmLayer.innerHTML='<section class="wa-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="waDisableConfirmTitle" aria-describedby="waDisableConfirmText"><div class="wa-confirm-eyebrow">WATCH ARCHIVE / SHARE</div><h3 id="waDisableConfirmTitle">공유를 중단할까요?</h3><p id="waDisableConfirmText">기존 공유 링크와 이미지가 더 이상 열리지 않게 됩니다.</p><div class="wa-confirm-actions"><button type="button" class="wa-confirm-cancel" id="waDisableCancel">취소</button><button type="button" class="wa-confirm-accept" id="waDisableAccept">공유 중단</button></div></section>';
    parent.appendChild(confirmLayer);
    confirmLayer.querySelector('#waDisableCancel').addEventListener('click',()=>confirmLayer.remove());
    confirmLayer.addEventListener('click',event=>{if(event.target===confirmLayer)confirmLayer.remove()});
    confirmLayer.querySelector('#waDisableAccept').addEventListener('click',()=>performDisableCollectionShare(boxId,confirmLayer));
  }
  async function performDisableCollectionShare(boxId,confirmLayer) {
    const accept=confirmLayer?.querySelector('#waDisableAccept');
    if(accept){accept.disabled=true;accept.textContent='처리 중…'}
    const {data:share,error:readError}=await supabaseClient.from('collection_shares').select('cover_image_url,watch_items').eq('box_id',boxId).eq('user_id',currentUser.id).maybeSingle();
    if(readError){
      if(accept){accept.disabled=false;accept.textContent='다시 시도'}
      toast('공유 정보를 확인하지 못했어요: '+readError.message);return;
    }
    const {error}=await supabaseClient.from('collection_shares').update({is_active:false,updated_at:new Date().toISOString()}).eq('box_id',boxId).eq('user_id',currentUser.id);
    if(error){
      if(accept){accept.disabled=false;accept.textContent='다시 시도'}
      toast('공유 중단에 실패했어요: '+error.message);return;
    }
    const urls=[share?.cover_image_url,...(share?.watch_items||[]).map(item=>item.image_url)].filter(Boolean);
    const paths=[...new Set(urls.map(publicPath).filter(Boolean))];
    if(paths.length){
      const {error:removeError}=await supabaseClient.storage.from(bucket).remove(paths);
      if(removeError)console.warn('Disabled share images cleanup failed',removeError);
    }
    // Close the entire share sheet only after the deactivation succeeds; do not reopen the editor.
    document.getElementById('collectionShareOverlay')?.remove();
    toast('컬렉션 공유를 중단했어요');
  }
  async function disableCollectionShare(boxId) {
    showDisableShareConfirm(boxId);
  }
  function loadCanvasImage(url) {
    return new Promise(resolve=>{if(!url)return resolve(null);const image=new Image();image.crossOrigin='anonymous';image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src=url});
  }
  window.openCollectionShareModal=openCollectionShareModal;
  window.openCollectionSharePreview=openCollectionSharePreview;

})();