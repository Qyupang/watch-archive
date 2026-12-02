(function(){
'use strict';
const CSS = [
'.ai-export-page .ai-export-intro{padding:17px;border:1px solid var(--line);border-radius:14px;background:var(--paper);margin-bottom:16px}',
'.ai-export-page .ai-export-intro p{font-size:12px;line-height:1.7;color:var(--muted);margin:8px 0 0}',
'.ai-export-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:18px 0 10px}',
'.ai-export-tool-actions{display:flex;gap:7px}',
'.ai-export-text-button{border:1px solid var(--line);border-radius:999px;background:var(--paper);color:var(--ink);padding:7px 11px;font-size:11px}',
'.ai-export-list{display:grid;gap:8px}',
'.ai-export-watch{display:grid;grid-template-columns:22px 58px minmax(0,1fr);gap:11px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:13px;background:var(--paper);cursor:pointer}',
'.ai-export-watch input{width:17px;height:17px;accent-color:var(--ink);margin:0}',
'.ai-export-watch img,.ai-export-no-photo{width:58px;height:58px;border-radius:8px;object-fit:cover;background:var(--soft)}',
'.ai-export-no-photo{display:grid;place-items:center;color:var(--muted);font-size:9px}',
'.ai-export-watch-copy{min-width:0}.ai-export-watch-copy strong{display:block;font-size:13px;line-height:1.4;overflow-wrap:anywhere}',
'.ai-export-watch-copy small{display:block;margin-top:4px;color:var(--muted);font-size:10px}',
'.ai-export-watch.selected{border-color:var(--ink);background:var(--soft)}',
'.ai-export-summary{padding:13px 14px;border:1px solid var(--line);border-radius:12px;background:var(--paper);margin:16px 0}',
'.ai-export-summary strong{font:25px Georgia,serif}.ai-export-summary small{display:block;color:var(--muted);font-size:10px;margin-top:3px}',
'.ai-export-primary{width:100%;min-height:49px;border:1px solid var(--ink);border-radius:12px;background:var(--ink);color:var(--bg);font-size:13px;font-weight:650}',
'.ai-export-primary:disabled{opacity:.45;cursor:not-allowed}',
'.ai-export-progress{font-size:11px;line-height:1.6;color:var(--muted);margin-top:10px;min-height:18px}',
'.ai-export-back{border:1px solid var(--line);border-radius:50%;width:40px;height:40px;background:transparent;color:var(--ink);font-size:18px}',
'.ai-export-group-label{font-size:10px;letter-spacing:.14em;color:var(--muted);font-weight:700;margin:18px 0 8px}'
].join('');
function addStyle(){if(document.getElementById('aiExportStyle'))return;const s=document.createElement('style');s.id='aiExportStyle';s.textContent=CSS;document.head.appendChild(s)}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function photoFor(w){return (w.photos||[]).find(x=>x.cover)||(w.photos||[])[0]||null}
function label(w){return [w.brand,w.model].filter(Boolean).join(' ')||'이름 없는 시계'}
function dateText(v){return v?String(v).slice(0,10):'—'}
function won(v){if(v===null||v===undefined||v==='')return '—';const n=Number(v);return Number.isFinite(n)?n.toLocaleString('ko-KR')+'원':String(v)}
function watchMarkdown(w,photoName,wearRows,historyRows){
 const rows=[['브랜드',w.brand],['모델',w.model],['레퍼런스',w.reference],['케이스 크기',w.size],['무브먼트',w.movement],['컬렉션 구분',w.status==='owned'?'My Watches':'Archive'],['보유 상태',w.possession_status],['구매일',w.purchase_date],['구매 가격',w.purchase_price],['구매 경로',w.purchase_source],['관세',w.customs_duty],['판매 가격',w.sale_price],['판매일',w.sale_date],['현재 평가금액',w.current_value],['평가 기준일',w.valuation_date],['오버홀 날짜',w.overhaul_date],['태그',(w.tags||[]).join(', ')]];
 let out='# '+label(w)+'\n\n';
 if(photoName)out+='![대표 사진](../images/'+photoName+')\n\n';
 out+='## 기본 정보\n\n'+rows.map(([k,v])=>'- **'+k+'**: '+(v===null||v===undefined||v===''?'—':String(v))).join('\n')+'\n\n';
 if(w.note)out+='## 개인 메모\n\n'+w.note+'\n\n';
 if(w.purchase_reason)out+='## 구매 이유\n\n'+w.purchase_reason+'\n\n';
 if(Array.isArray(w.repair_history)&&w.repair_history.length)out+='## 수리 및 정비 이력\n\n'+w.repair_history.map(x=>'- '+dateText(x.date)+' · '+(x.note||'내용 미기록')+(x.cost?' · '+won(x.cost):'')).join('\n')+'\n\n';
 if(wearRows.length)out+='## 착용 기록\n\n'+wearRows.map(x=>'- '+dateText(x.wear_date)+(x.note?' · '+x.note:'')).join('\n')+'\n\n';
 if(historyRows.length)out+='## 변경 이력\n\n'+historyRows.map(x=>'- '+dateText(x.event_date)+' · '+(x.event_type||'기록')+(x.note?' · '+x.note:'')).join('\n')+'\n\n';
 return out;
}
function render(){
 addStyle();
 const root=document.querySelector('#app');if(!root)return;
 const list=watches.slice().sort((a,b)=>String(a.brand||'').localeCompare(String(b.brand||''))||String(a.model||'').localeCompare(String(b.model||'')));
 const selected=new Set();window.__aiExportSelected=selected;
 const owned=list.filter(w=>w.status==='owned'),archive=list.filter(w=>w.status!=='owned');
 const item=w=>{const p=photoFor(w);return '<label class="ai-export-watch" data-ai-watch="'+esc(w.id)+'"><input type="checkbox" value="'+esc(w.id)+'" aria-label="'+esc(label(w))+' 선택"><span>'+(p&&p.src?'<img src="'+esc(p.src)+'" alt="">':'<span class="ai-export-no-photo">NO PHOTO</span>')+'</span><span class="ai-export-watch-copy"><strong>'+esc(label(w))+'</strong><small>'+esc(w.reference||'레퍼런스 미등록')+' · '+(w.status==='owned'?'My Watches':'Archive')+(p?' · 대표 사진 1장':' · 사진 없음')+'</small></span></label>'};
 root.innerHTML='<main class="app ai-export-page"><div class="top"><div><div class="eyebrow">WATCH ARCHIVE / AI TOOLS</div><div class="brand">AI Export</div></div><button class="ai-export-back" type="button" onclick="navigateMainTab(&quot;more&quot;)" aria-label="뒤로">←</button></div>'+
 '<section class="ai-export-intro"><strong>내 시계 정보를 AI에게 전달하세요</strong><p>선택한 시계의 상세 정보와 대표 사진을 Markdown, JSON, ZIP 파일로 정리합니다. 외부 AI API로 데이터를 전송하지 않으며, 파일은 이 기기에서 생성됩니다.</p></section>'+
 '<div class="ai-export-toolbar"><strong>내보낼 시계를 선택해 주세요</strong><span class="ai-export-tool-actions"><button type="button" class="ai-export-text-button" onclick="aiExportSelectAll(true)">전체 선택</button><button type="button" class="ai-export-text-button" onclick="aiExportSelectAll(false)">선택 해제</button></span></div>'+
 (owned.length?'<div class="ai-export-group-label">MY WATCHES · '+owned.length+'</div><div class="ai-export-list">'+owned.map(item).join('')+'</div>':'')+
 (archive.length?'<div class="ai-export-group-label">ARCHIVE · '+archive.length+'</div><div class="ai-export-list">'+archive.map(item).join('')+'</div>':'')+
 '<div class="ai-export-summary"><strong id="aiExportSelectedCount">0</strong><small>선택된 시계 · 대표 사진은 시계당 최대 1장 포함</small></div>'+
 '<button class="ai-export-primary" id="aiExportDownload" type="button" disabled onclick="runAiExport()">AI용 ZIP 파일 만들기</button><div class="ai-export-progress" id="aiExportProgress" aria-live="polite">시계를 선택하면 내보내기를 시작할 수 있습니다.</div>'+
 '<p class="small" style="line-height:1.7;margin-top:18px">구매 가격, 평가금액, 메모 등 선택한 시계에 입력된 정보가 파일에 포함됩니다. 공유하기 전에 포함된 내용을 확인해 주세요.</p></main>'+nav('more');
 root.querySelectorAll('.ai-export-watch input').forEach(input=>input.addEventListener('change',()=>{
  if(input.checked)selected.add(input.value);else selected.delete(input.value);
  input.closest('.ai-export-watch')?.classList.toggle('selected',input.checked);
  const count=document.getElementById('aiExportSelectedCount');if(count)count.textContent=String(selected.size);
  const button=document.getElementById('aiExportDownload');if(button)button.disabled=!selected.size;
 }));
}
window.aiExportSelectAll=function(flag){const root=document.querySelector('.ai-export-page');if(!root)return;root.querySelectorAll('.ai-export-watch input').forEach(input=>{input.checked=!!flag;input.dispatchEvent(new Event('change'))})};
window.openAiExportPage=render;
window.runAiExport=async function(){
 const selected=window.__aiExportSelected||new Set(),ids=[...selected];if(!ids.length){toast('내보낼 시계를 선택해 주세요.');return}
 const button=document.getElementById('aiExportDownload'),progress=document.getElementById('aiExportProgress'),set=s=>{if(progress)progress.textContent=s};
 if(button){button.disabled=true;button.textContent='파일 생성 중…'}
 try{
  if(!window.JSZip){set('압축 도구를 불러오는 중…');await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';script.onload=resolve;script.onerror=()=>reject(new Error('ZIP 도구를 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.'));document.head.appendChild(script)})}
  const chosen=watches.filter(w=>selected.has(String(w.id))),watchIds=chosen.map(w=>w.id),userId=currentUser?.id;if(!userId)throw new Error('로그인 정보를 확인할 수 없습니다.');
  set('착용 및 변경 이력을 확인하고 있습니다…');let wear=[];
  try{await ensureWearLogsLoaded();wear=(wearLogs||[]).filter(x=>watchIds.includes(x.watch_id))}catch(e){console.warn('Wear log export skipped',e)}
  let history=[];const {data:historyRows,error:historyError}=await supabaseClient.from('watch_history').select('*').eq('user_id',userId).in('watch_id',watchIds).order('event_date',{ascending:false});
  if(!historyError)history=historyRows||[];else console.warn('Watch history export skipped',historyError);
  const photoMeta=chosen.map(w=>({watch:w,photo:photoFor(w)})).filter(x=>x.photo?.path),paths=[...new Set(photoMeta.map(x=>x.photo.path))],signedByPath={};
  if(paths.length){set('대표 사진 '+paths.length+'장을 준비하고 있습니다…');const {data:signed,error}=await supabaseClient.storage.from('watch-photos').createSignedUrls(paths,600);if(error)throw error;(signed||[]).forEach((x,i)=>{if(x.signedUrl)signedByPath[paths[i]]=x.signedUrl})}
  const zip=new JSZip(),images=zip.folder('images'),watchFolder=zip.folder('watches'),photoFileById={};
  for(let i=0;i<chosen.length;i++){const w=chosen[i],p=photoFor(w);if(p?.path&&signedByPath[p.path]){set('대표 사진 다운로드 중… '+(i+1)+' / '+chosen.length);const response=await fetch(signedByPath[p.path]);if(!response.ok)throw new Error('대표 사진을 다운로드하지 못했습니다: '+label(w));const blob=await response.blob(),ext=(blob.type.split('/')[1]||'jpg').replace(/[^a-z0-9]/gi,'')||'jpg',name='watch_'+String(i+1).padStart(2,'0')+'.'+ext;images.file(name,blob);photoFileById[w.id]=name}}
  const exported=chosen.map((w,i)=>{
   const wearRows=wear.filter(x=>x.watch_id===w.id),historyForWatch=history.filter(x=>x.watch_id===w.id),photoName=photoFileById[w.id]||null;
   const item={id:w.id,collection:w.status==='owned'?'My Watches':'Archive',brand:w.brand||null,model:w.model||null,reference:w.reference||null,size:w.size||null,movement:w.movement||null,possession_status:w.possession_status||null,purchase_date:w.purchase_date||null,purchase_price:w.purchase_price??null,purchase_source:w.purchase_source||null,customs_duty:w.customs_duty??null,sale_price:w.sale_price??null,sale_date:w.sale_date||null,sale_reason:w.sale_reason||null,current_value:w.current_value??null,valuation_date:w.valuation_date||null,valuation_source:w.valuation_source||null,purchase_reason:w.purchase_reason||null,overhaul_date:w.overhaul_date||null,repair_history:w.repair_history||[],tags:w.tags||[],note:w.note||null,favorite:!!w.favorite,created_at:w.createdAt||null,updated_at:w.updatedAt||null,representative_image:photoName?'images/'+photoName:null,wear_logs:wearRows,history:historyForWatch};
   const safe=(String(i+1).padStart(2,'0')+'_'+(w.brand||'watch')+'_'+(w.model||'watch')).replace(/[\\/:*?"<>|]/g,'_').slice(0,100);
   watchFolder.file(safe+'.md',watchMarkdown(w,photoName,wearRows,historyForWatch));return item;
  });
  const json={format:'watch-archive-ai-export',version:'1.0',exported_at:new Date().toISOString(),source:'Watch Archive',instructions:'이 파일은 사용자가 선택한 시계의 개인 컬렉션 기록입니다. 기록되지 않은 사양이나 사실을 추측하지 말고, 정보가 없는 항목은 미기록으로 취급하세요. 대표 사진은 각 시계당 최대 1장입니다. 사용자 입력 메모와 구조화된 데이터는 공식 제조사 사양과 구분하세요.',watches:exported};
  zip.file('collection.json',JSON.stringify(json,null,2));
  zip.file('README.md',['# Watch Archive · AI Export','', '내보낸 시계: '+chosen.length+'개','내보낸 시각: '+new Date().toLocaleString('ko-KR'),'대표 사진: '+Object.keys(photoFileById).length+'장','','## AI에게 요청할 때','', '첨부된 collection.json과 watches 폴더의 Markdown은 선택한 시계의 기록입니다. images 폴더에는 시계별 대표 사진이 있습니다.','', '답변 시 기록된 정보와 추정·외부 지식을 구분하고, 확인되지 않은 레퍼런스나 사양을 단정하지 마세요.','', '## 포함된 시계','',...chosen.map(w=>'- '+label(w)+(w.reference?' · '+w.reference:'')+(photoFileById[w.id]?' · 대표 사진 포함':' · 사진 없음'))].join('\n'));
  zip.file('collection.md',['# My Watch Collection','',...chosen.map(w=>'## '+label(w)+'\n\n'+watchMarkdown(w,null,wear.filter(x=>x.watch_id===w.id),history.filter(x=>x.watch_id===w.id)))].join('\n---\n\n'));
  set('ZIP 파일을 압축하고 있습니다…');const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:5}});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='watch-archive-ai-export-'+new Date().toISOString().slice(0,10)+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  set('완료됐습니다. ZIP 파일을 AI 대화에 첨부해 질문해 보세요.');toast('AI Export 파일을 만들었어요.');
 }catch(error){console.error('[AI Export] failed',error);set('내보내기에 실패했습니다: '+(error.message||error));toast('AI Export 실패: '+(error.message||error))}
 finally{if(button){button.disabled=false;button.textContent='다시 ZIP 만들기'}}
};
function injectMenuItem(){
 const list=document.querySelector('.more-menu-list');if(!list||list.querySelector('[data-ai-export-menu]'))return;
 const item=document.createElement('button');item.type='button';item.className='more-menu-item';item.dataset.aiExportMenu='1';
 item.innerHTML='<span class="more-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M4 17v3h16v-3"/></svg></span><span class="more-menu-copy"><strong>AI Export</strong><small>내 시계 정보와 대표 사진 내보내기</small></span><span class="more-menu-chevron">›</span>';
 item.addEventListener('click',render);list.insertBefore(item,list.children[3]||null);
}
const observer=new MutationObserver(injectMenuItem);
function start(){const app=document.getElementById('app');if(app){observer.observe(app,{childList:true,subtree:true});injectMenuItem()}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();