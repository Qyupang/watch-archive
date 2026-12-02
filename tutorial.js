/* Watch Archive · Guided Help v2 */
(function(){
 'use strict';
 const TUTORIAL_KEY='watch-archive-tutorial-v2';
 const NEWS_KEY='watch-archive-whats-new-v2';
 const tours={
  overview:[
   {tab:'watches',selector:'.tabs',kicker:'MY WATCHES · 01',title:'나의 시계를 한곳에',body:'보유 중인 시계와 아카이브를 이곳에서 관리합니다. 상단 탭으로 My Watches와 Archive를 전환할 수 있어요.'},
   {tab:'watches',selector:'#collectionOverview',kicker:'COLLECTION · 02',title:'컬렉션을 한눈에',body:'등록한 시계 수와 컬렉션 현황을 빠르게 확인할 수 있습니다.'},
   {tab:'watches',selector:'.fab',kicker:'ADD A WATCH · 03',title:'새로운 시계 등록',body:'오른쪽 아래 + 버튼으로 시계를 추가할 수 있어요. 직접 눌러 등록 화면을 살펴보세요.',action:'click'},
   {tab:'boxes',selector:'.box-intro',kicker:'COLLECTIONS · 04',title:'취향별 보관함',body:'시계를 계절이나 스타일, 테마에 따라 나만의 보관함으로 구성할 수 있습니다.'},
   {tab:'wear',selector:'.wear-calendar',kicker:'WEAR LOG · 05',title:'매일의 착용 기록',body:'달력에서 날짜를 선택하고 그날 착용한 시계를 기록하세요. 기추일과 방출일도 함께 확인할 수 있습니다.'},
   {tab:'wear',selector:'.wear-panel',kicker:'DAILY CHECK-IN · 06',title:'기록을 통계로',body:'착용 기록은 월별 회고와 착용 빈도, 시계별 Cost Per Wear 통계에 반영됩니다.'}
  ],
  watches:[
   {tab:'watches',selector:'.tabs',kicker:'MY WATCHES · 01',title:'보유 시계와 아카이브',body:'My Watches는 현재 보유한 시계, Archive는 보유 여부와 관계없이 기록해 둔 시계를 모아보는 공간입니다.'},
   {tab:'watches',selector:'#homeSearch',kicker:'SEARCH · 02',title:'빠르게 찾아보기',body:'브랜드, 모델, 레퍼런스와 태그를 검색해 원하는 시계를 찾을 수 있습니다.'},
   {tab:'watches',selector:'.fab',kicker:'NEW ENTRY · 03',title:'시계 등록 직접 해보기',body:'아래 + 버튼을 눌러 등록 화면을 열어보세요. 입력 화면을 둘러본 뒤 저장하지 않고 닫아도 됩니다.',action:'click'}
  ],
  collections:[
   {tab:'boxes',selector:'.box-intro',kicker:'MY COLLECTIONS · 01',title:'나만의 보관함',body:'시계를 계절, 스타일, 브랜드 등 원하는 기준으로 묶어 보관할 수 있습니다.'},
   {tab:'boxes',selector:'.box-card, .box-empty',kicker:'COLLECTION · 02',title:'보관함 열어보기',body:'보관함을 선택하면 포함된 시계들을 한곳에서 감상하고 관리할 수 있습니다.'}
  ],
  wear:[
   {tab:'wear',selector:'.wear-calendar',kicker:'CALENDAR · 01',title:'날짜별 착용 기록',body:'달력에서 날짜를 선택하면 해당 날짜의 착용 기록과 기추·방출 이력을 확인할 수 있습니다.'},
   {tab:'wear',selector:'#wearWatch',kicker:'DAILY CHECK-IN · 02',title:'대표 시계 선택',body:'선택한 날짜에 가장 대표적으로 착용한 시계를 선택하세요.'},
   {tab:'wear',selector:'#wearNote',kicker:'MEMORY · 03',title:'그날의 메모 남기기',body:'시계를 선택한 이유나 기억하고 싶은 순간을 메모로 남길 수 있습니다.'},
   {tab:'wear',selector:'.wear-panel .action.primary',kicker:'SAVE · 04',title:'착용 기록 저장',body:'실제 저장은 이 버튼을 눌렀을 때 진행됩니다. 튜토리얼에서는 저장하지 않고 사용법만 안내합니다.'}
  ],
  aiExport:[
   {tab:'more',selector:'[data-ai-export-menu]',kicker:'AI EXPORT · 01',title:'AI Export 열기',body:'AI Export 2.0을 눌러 내보낼 시계와 데이터 범위를 선택해 보세요.',action:'click'}
  ]
 };
 let tourName='overview',steps=[],index=0,active=false,layer=null,card=null,spot=null,launcher=null,mode='tour';
 const NEWS={version:'2.0',title:'A more helpful Watch Archive',items:['화면 위에서 실제 UI를 강조하는 단계별 사용 안내','My Watches, Collections, Wear 등 기능별 가이드','새로운 기능과 변경점을 알려주는 What’s New']};
 const css=`#waTutorialLauncher{position:fixed;left:max(16px,env(safe-area-inset-left));bottom:calc(94px + env(safe-area-inset-bottom,0px));z-index:9900;width:42px;height:42px;border:1px solid var(--line,#d9d5cc);border-radius:50%;background:var(--paper,#fffdf8);color:var(--ink,#171717);box-shadow:0 4px 16px #00000018;font:600 17px Georgia,serif}
 #waTutorialLayer{position:fixed;inset:0;z-index:10000;pointer-events:none}
 #waTutorialShade{position:fixed;inset:0;background:rgba(20,18,15,.62);pointer-events:auto}
 #waTutorialSpot{position:fixed;z-index:2;border:1.5px solid #f7f4ec;border-radius:13px;box-shadow:0 0 0 5px rgba(247,244,236,.16);pointer-events:none;transition:all .22s ease}
 #waTutorialCard{position:fixed;z-index:3;left:16px;right:16px;bottom:calc(18px + env(safe-area-inset-bottom,0px));max-width:520px;margin:0 auto;padding:21px 20px 17px;border:1px solid var(--line,#d9d5cc);border-radius:18px;background:var(--paper,#fffdf8);color:var(--ink,#171717);box-shadow:0 16px 48px #0005;pointer-events:auto;animation:waTutorialIn .22s ease-out}
 #waTutorialCard .wa-tut-kicker{font-size:9px;letter-spacing:.19em;font-weight:750;color:var(--muted,#77736b);margin-bottom:9px}
 #waTutorialCard h2{font:600 25px/1.2 Georgia,serif;margin:0 0 9px}
 #waTutorialCard p{font-size:13px;line-height:1.7;color:var(--muted,#77736b);margin:0}
 #waTutorialCard .wa-tut-progress{display:flex;gap:5px;margin:17px 0 16px}
 #waTutorialCard .wa-tut-progress i{height:3px;flex:1;border-radius:3px;background:var(--line,#d9d5cc)}
 #waTutorialCard .wa-tut-progress i.on{background:var(--ink,#171717)}
 #waTutorialCard .wa-tut-actions{display:flex;align-items:center;gap:8px}
 #waTutorialCard button{height:43px;border-radius:999px;padding:0 15px;font-size:12px;font-weight:650}
 #waTutorialCard .wa-tut-skip{border:0;background:transparent;color:var(--muted,#77736b);padding:0 7px}
 #waTutorialCard .wa-tut-next{margin-left:auto;border:1px solid var(--ink,#171717);background:var(--ink,#171717);color:var(--paper,#fffdf8);min-width:112px}
 #waTutorialCard .wa-tut-prev{border:1px solid var(--line,#d9d5cc);background:transparent;color:var(--ink,#171717)}
 #waTutorialCard .wa-tut-options{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:16px}
 #waTutorialCard .wa-tut-options[hidden],#waTutorialCard .wa-tut-news[hidden],#waTutorialCard .wa-tut-progress[hidden]{display:none!important}
 #waTutorialCard .wa-tut-option{min-height:58px;border:1px solid var(--line,#d9d5cc);border-radius:12px;background:transparent;color:var(--ink,#171717);text-align:left;padding:10px 12px}
 #waTutorialCard .wa-tut-option strong{display:block;font-size:12px}
 #waTutorialCard .wa-tut-option small{display:block;margin-top:4px;color:var(--muted,#77736b);font-size:10px}
 #waTutorialCard .wa-tut-news{padding-left:18px;margin:14px 0 0;color:var(--muted,#77736b);font-size:12px;line-height:1.8}
 @keyframes waTutorialIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
 html.dark #waTutorialCard{background:#22201d;color:#f1eee7;border-color:#3b3833}
 html.dark #waTutorialCard .wa-tut-next{background:#f1eee7;color:#171614;border-color:#f1eee7}
 html.dark #waTutorialCard .wa-tut-prev,html.dark #waTutorialCard .wa-tut-option{color:#f1eee7;border-color:#514c44}
 @media(min-width:700px){#waTutorialCard{bottom:28px;left:auto;right:28px;margin:0;width:390px}}
 @media(prefers-reduced-motion:reduce){#waTutorialCard{animation:none}#waTutorialSpot{transition:none}}`;
 function addStyles(){if(document.getElementById('waTutorialStyles'))return;const st=document.createElement('style');st.id='waTutorialStyles';st.textContent=css;document.head.appendChild(st)}
 function ensureLauncher(){if(launcher&&launcher.isConnected)return;launcher=document.createElement('button');launcher.id='waTutorialLauncher';launcher.type='button';launcher.textContent='?';launcher.setAttribute('aria-label','사용법 및 새 소식');launcher.title='사용법 및 새 소식';launcher.onclick=openHelp;document.body.appendChild(launcher)}
 function ensureLayer(){if(layer&&layer.isConnected)return;layer=document.createElement('div');layer.id='waTutorialLayer';layer.innerHTML='<div id="waTutorialShade"></div><div id="waTutorialSpot"></div><section id="waTutorialCard" role="dialog" aria-modal="true" aria-labelledby="waTutorialTitle"><div class="wa-tut-kicker"></div><h2 id="waTutorialTitle"></h2><p></p><div class="wa-tut-progress"></div><div class="wa-tut-options" hidden></div><ul class="wa-tut-news" hidden></ul><div class="wa-tut-actions"><button class="wa-tut-skip" type="button">닫기</button><button class="wa-tut-prev" type="button">이전</button><button class="wa-tut-next" type="button">다음</button></div></section>';document.body.appendChild(layer);card=layer.querySelector('#waTutorialCard');spot=layer.querySelector('#waTutorialSpot');layer.querySelector('#waTutorialShade').onclick=close;layer.querySelector('.wa-tut-skip').onclick=close;layer.querySelector('.wa-tut-prev').onclick=()=>go(index-1);layer.querySelector('.wa-tut-next').onclick=()=>go(index+1)}
 function target(){return steps[index]?.selector?document.querySelector(steps[index].selector):null}
 function position(){if(!active)return;const el=target();if(!el){spot.style.display='none';card.style.top='';card.style.bottom='calc(18px + env(safe-area-inset-bottom,0px))';return}const r=el.getBoundingClientRect(),p=5;spot.style.display='block';spot.style.left=Math.max(6,r.left-p)+'px';spot.style.top=Math.max(6,r.top-p)+'px';spot.style.width=Math.min(innerWidth-12,r.width+p*2)+'px';spot.style.height=Math.min(innerHeight-12,r.height+p*2)+'px';const pad=mode==='tour'?265:230;if(r.bottom>innerHeight-pad){card.style.top='calc(18px + env(safe-area-inset-top,0px))';card.style.bottom='auto'}else{card.style.top='';card.style.bottom='calc(18px + env(safe-area-inset-bottom,0px))'}if(steps[index]?.action==='click'){const x=Math.max(0,r.left-5),y=Math.max(0,r.top-5),right=Math.min(innerWidth,r.right+5),bottom=Math.min(innerHeight,r.bottom+5);const poly='polygon(0 0,100% 0,100% 100%,0 100%,0 0, '+x+'px '+y+'px, '+x+'px '+bottom+'px, '+right+'px '+bottom+'px, '+right+'px '+y+'px, '+x+'px '+y+'px)';document.getElementById('waTutorialShade').style.clipPath=poly;document.getElementById('waTutorialShade').style.pointerEvents='auto'}else{document.getElementById('waTutorialShade').style.clipPath='none';document.getElementById('waTutorialShade').style.pointerEvents='auto'}}
 function showMenu(){mode='menu';active=true;ensureLayer();spot.style.display='none';document.getElementById('waTutorialShade').style.clipPath='none';document.getElementById('waTutorialShade').style.pointerEvents='auto';card.querySelector('.wa-tut-kicker').textContent='WATCH ARCHIVE / HELP';card.querySelector('h2').textContent='무엇을 도와드릴까요?';card.querySelector('p').textContent='필요한 기능의 사용법을 골라 확인해 보세요.';card.querySelector('.wa-tut-progress').innerHTML='';const opts=card.querySelector('.wa-tut-options');opts.hidden=false;opts.innerHTML=[['overview','전체 둘러보기','주요 기능 6단계'],['watches','My Watches','시계 등록과 검색'],['collections','Collections','나만의 보관함'],['wear','Wear Log','착용 기록과 메모'],['aiExport','AI Export','AI용 데이터 내보내기']].map(x=>'<button class="wa-tut-option" data-tour="'+x[0]+'"><strong>'+x[1]+'</strong><small>'+x[2]+'</small></button>').join('');opts.querySelectorAll('button[data-tour]').forEach(b=>b.onclick=()=>startTour(b.dataset.tour));const newsButton=document.createElement('button');newsButton.className='wa-tut-option';newsButton.innerHTML='<strong>What’s New</strong><small>최근 업데이트 확인</small>';newsButton.onclick=()=>showNews(true);opts.appendChild(newsButton);card.querySelector('.wa-tut-news').hidden=true;card.querySelector('.wa-tut-actions').style.display='none';card.querySelector('.wa-tut-skip').textContent='닫기'}
 function openHelp(){addStyles();ensureLauncher();ensureLayer();showMenu();document.getElementById('waTutorialLayer').style.display='block'}
 function startTour(name){tourName=tours[name]?name:'overview';steps=tours[tourName].map(step=>({...step}));index=0;mode='tour';card.querySelector('.wa-tut-options').hidden=true;card.querySelector('.wa-tut-news').hidden=true;card.querySelector('.wa-tut-actions').style.display='flex';active=true;go(0);window.addEventListener('click',onTargetClick,true)}
 function onTargetClick(e){const step=steps[index];if(!active||step?.action!=='click')return;const el=target();if(el&&(e.target===el||el.contains(e.target))){window.removeEventListener('click',onTargetClick,true);setTimeout(()=>{const editor=document.querySelector('.overlay .new-watch-sheet');if(editor){steps.splice(index+1,0,{tab:'watches',selector:'.new-watch-sheet .new-watch-photo-title',kicker:'TRY IT · 04',title:'등록 화면 살펴보기',body:'브랜드와 모델, 레퍼런스 등 입력 항목을 확인해 보세요. 연습 중에는 저장하지 않아도 됩니다.'},{tab:'watches',selector:'.new-watch-sheet .close',kicker:'FINISH · 05',title:'안전하게 마무리',body:'오른쪽 위 닫기를 누르면 등록을 취소하고 원래 화면으로 돌아갑니다.',action:'click'});index++;render()}else if(document.querySelector('.ai-export-page')){steps.splice(index+1,0,{tab:'more',selector:'.ai-export-intro',kicker:'AI EXPORT · 02',title:'내보내기 범위 정하기',body:'시계별 선택과 컬렉션 분석, 착용 이력, 개인 기록 등 필요한 데이터만 포함할 수 있습니다.'},{tab:'more',selector:'.ai-export-options',kicker:'AI EXPORT · 03',title:'포함할 항목 선택',body:'내보낼 데이터 범위를 체크하고 대표 사진은 시계당 최대 1장으로 포함할 수 있습니다.'},{tab:'more',selector:'#aiExportDownload',kicker:'AI EXPORT · 04',title:'내 기기에서 ZIP 생성',body:'선택한 데이터는 별도 AI API 전송 없이 이 기기에서 ZIP 파일로 만들어집니다.'});index++;render()}else go(index+1)},180)}}
 function render(){const step=steps[index];if(!step)return close();card.querySelector('.wa-tut-kicker').textContent=step.kicker;card.querySelector('h2').textContent=step.title;card.querySelector('p').textContent=step.body;card.querySelector('.wa-tut-progress').innerHTML=steps.map((_,i)=>'<i class="'+(i<=index?'on':'')+'"></i>').join('');card.querySelector('.wa-tut-prev').style.visibility=index===0?'hidden':'visible';card.querySelector('.wa-tut-next').textContent=step.action==='click'?'직접 눌러보기':index===steps.length-1?'완료':'다음';requestAnimationFrame(()=>{position();const el=target();if(el){const r=el.getBoundingClientRect();if(r.top<90||r.bottom>innerHeight-220)el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});setTimeout(position,260)}})}
 function setTab(tab){if(typeof window.navigateMainTab==='function'&&window.activeMainTab!==tab)window.navigateMainTab(tab)}
 function go(n){if(n<0)return;if(n>=steps.length){close();return}index=n;setTab(steps[index].tab);card.querySelector('.wa-tut-options').hidden=true;card.querySelector('.wa-tut-news').hidden=true;card.querySelector('.wa-tut-actions').style.display='flex';setTimeout(render,steps[index].tab==='wear'?500:260)}
 function close(){active=false;const shade=document.getElementById('waTutorialShade');if(shade){shade.style.clipPath='none';shade.style.pointerEvents='auto'}if(layer)layer.style.display='none';window.removeEventListener('click',onTargetClick,true);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);if(mode==='tour'){try{localStorage.setItem(TUTORIAL_KEY,'seen')}catch(e){}}}
 function showNews(force=false){addStyles();ensureLauncher();ensureLayer();mode='news';active=true;spot.style.display='none';const shade=document.getElementById('waTutorialShade');shade.style.clipPath='none';shade.style.pointerEvents='auto';card.querySelector('.wa-tut-kicker').textContent='WHAT’S NEW · '+NEWS.version;card.querySelector('h2').textContent=NEWS.title;card.querySelector('p').textContent='Watch Archive 사용 경험을 개선했어요.';card.querySelector('.wa-tut-progress').innerHTML='';card.querySelector('.wa-tut-options').hidden=true;const list=card.querySelector('.wa-tut-news');list.hidden=false;list.innerHTML=NEWS.items.map(x=>'<li>'+x+'</li>').join('');card.querySelector('.wa-tut-actions').style.display='flex';card.querySelector('.wa-tut-prev').style.display='none';card.querySelector('.wa-tut-skip').textContent='나중에';card.querySelector('.wa-tut-next').textContent='확인';card.querySelector('.wa-tut-next').onclick=()=>{try{localStorage.setItem(NEWS_KEY,NEWS.version)}catch(e){}close()};layer.style.display='block'}
 function init(){addStyles();ensureLauncher();let seen='',news='';try{seen=localStorage.getItem(TUTORIAL_KEY)||'';news=localStorage.getItem(NEWS_KEY)||''}catch(e){}if(!seen){setTimeout(()=>{if(!active&&document.querySelector('#app main.app')){steps=tours.overview;tourName='overview';startTour('overview')}},2500)}else if(news!==NEWS.version){setTimeout(()=>{if(!active&&document.querySelector('#app main.app'))showNews()},3200)}}
 window.WatchArchiveTutorial={start:()=>openHelp(),startTour,finish:close,showWhatsNew:()=>showNews(true),openHelp};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();