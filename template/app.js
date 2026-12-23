'use strict';
const {course,lessons,strings:T}=JSON.parse(document.getElementById('course-data').textContent);
const KEY='articles-hub:'+course.id;
const fmt=(key,v={})=>String(T[key]).replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);
const PATHS=course.paths&&Array.isArray(course.paths.options)&&course.paths.options.length?course.paths.options:null;
const LAST=lessons.length-1;
if('scrollRestoration' in history)history.scrollRestoration='manual';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const validIds=new Set(lessons.map(l=>l.id));
// Extra pages sit under their article: they open like an article but never count toward progress
const extras=lessons.flatMap(l=>(l.extras||[]).map(x=>Object.assign({},x,{parent:l,index:l.index+.5,level:'',takeaways:[]})));
const pages=new Map([...lessons,...extras].map(p=>[p.id,p])),isPage=id=>pages.has(id);
const PAGE_TITLE=course.title;  // the tab title stays fixed; it does not follow the article
const ICON={chev:'<svg class="icon chev" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.935 17.567a.8.8 0 0 0 1.132-.002l7-7.026a.8.8 0 0 0-.002-1.132l-7-6.974a.8.8 0 0 0-1.13 1.134l6.434 6.41-6.436 6.458a.8.8 0 0 0 .002 1.132"/></svg>',out:'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',play:'<svg class="icon play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.9-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14z" fill="currentColor"/></svg>',check:'<svg class="icon check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',close:'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',left:'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',right:'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'};
const escapeHTML=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formatInline=text=>escapeHTML(text).replace(/`([^`]+)`/g,'<code>$1</code>');
const pathIds=PATHS?PATHS.map(p=>p.id):['all'];
let state={role:pathIds[0],roleSelected:!PATHS,reading:{},positions:{},lastRead:null,celebrated:{}};
try{
 const saved=JSON.parse(localStorage.getItem(KEY));
 if(saved&&typeof saved==='object'){
  if(PATHS&&pathIds.includes(saved.role)){state.role=saved.role;state.roleSelected=saved.roleSelected===true}
  for(const [id,p] of Object.entries(saved.reading||{}))if(validIds.has(id)&&Number.isFinite(p))state.reading[id]=Math.max(0,Math.min(100,p));
  for(const [id,p] of Object.entries(saved.positions||{}))if(validIds.has(id)&&p&&Number.isFinite(p.ratio)&&Number.isFinite(p.y))state.positions[id]={y:Math.max(0,p.y),anchor:typeof p.anchor==='string'?p.anchor:'',ratio:Math.max(0,Math.min(1,p.ratio))};
  state.lastRead=validIds.has(saved.lastRead)?saved.lastRead:null;
  if(saved.celebrated&&typeof saved.celebrated==='object')for(const id of pathIds)if(saved.celebrated[id]===true)state.celebrated[id]=true;
 }
}catch(e){}
let activeId=null,restoring=true,restoreVersion=0,scrollFrame=0,saveTimer;
function pathOf(id){return PATHS?PATHS.find(p=>p.id===id):null}
function isRequired(l,role=state.role){const p=pathOf(role);return !p||p.required==='all'||!Array.isArray(p.required)||p.required.includes(l.index+1)}
function scoped(role=state.role){return lessons.filter(l=>isRequired(l,role))}
const hasOptional=()=>scoped().length<lessons.length;
function progress(){const list=scoped();const count=list.filter(l=>state.reading[l.id]===100).length;const value=list.reduce((sum,l)=>sum+(state.reading[l.id]||0),0)/list.length;return {count,total:list.length,percent:count===list.length?100:Math.min(99,Math.floor(value))}}
function save(){
 let ok=true;try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){ok=false}
 all('[data-save]').forEach(el=>{const message=ok?T.saved:T.cannotSave;if(el.textContent!==message)el.textContent=message});
}
function updateProgress(){
 const p=progress(),countText=fmt(hasOptional()||PATHS?'countRequired':'countDone',{n:p.count,t:p.total});$('#course-count').textContent=countText;$('#course-count').title=hasOptional()?fmt('countHintPartial',{t:p.total}):fmt('countHintAll',{t:p.total});$('#course-percent').textContent=p.percent+'%';$('#course-fill').style.width=p.percent+'%';$('#course-progress').setAttribute('aria-valuenow',p.percent);$('#side-count').textContent=fmt('sideCount',{n:p.count,t:p.total});$('#side-count').title=countText;$('#side-percent').textContent=p.percent+'%';$('#side-fill').style.width=p.percent+'%';$('#side-track').setAttribute('aria-valuenow',p.percent);
 $('#finish').hidden=p.percent!==100;
 for(const l of lessons){
  const link=$('#nav-'+l.id),value=state.reading[l.id]||0,done=value===100,optional=!isRequired(l);
  link.classList.toggle('done',done);link.classList.toggle('excluded',optional);link.setAttribute('aria-current',l.id===activeId?'page':'false');
  link.setAttribute('aria-label',fmt('navLabel',{n:l.index+1,title:l.title,optional:optional?T.optionalSuffix:'',read:value}));
  link.title=fmt('navTitle',{title:l.title,read:value});link.style.setProperty('--read',value+'%');
  const mark=link.querySelector('.lesson-index span'),want=String(l.index+1);if(!link.classList.contains('just-completed')&&mark.dataset.state!==want){mark.dataset.state=want;mark.textContent=want}
  const label=optional?T.optional:T.required,showTag=hasOptional();
  link.querySelector('.requirement').textContent=label;link.querySelector('.requirement').hidden=!showTag;link.querySelector('.requirement').classList.toggle('emphasis',showTag&&!optional);
  $('#card-'+l.id+' .article-kind').textContent=PATHS?label:'';
  const btn=$('#card-'+l.id+' .complete-btn');if(btn&&btn.dataset.state!==(done?'done':'todo')){btn.dataset.state=done?'done':'todo';btn.innerHTML=done?ICON.check+escapeHTML(T.completed):escapeHTML(T.markComplete);btn.setAttribute('aria-pressed',String(done));btn.title=done?T.undoHint:'';btn.setAttribute('aria-label',done?T.completedAria:T.markCompleteAria)}
  
 }
 for(const x of extras)$('#nav-'+x.id).setAttribute('aria-current',x.id===activeId?'page':'false');
 const current=lessons.find(l=>l.id===activeId);
 if(current){const n=state.reading[activeId]||0;$('#mobile-menu').setAttribute('aria-label',fmt('menuLabel',{n:current.index+1,read:n}))}
}
// The article just finished: its number turns into a check for about a second, then comes back. Only at that moment; a reload shows the number
function flashDone(id){
 const link=$('#nav-'+id),mark=link.querySelector('.lesson-index span');
 link.classList.add('just-completed');mark.dataset.state='check';mark.innerHTML=ICON.check;
 clearTimeout(link._flash);link._flash=setTimeout(()=>{link.classList.remove('just-completed');updateProgress();mark.classList.add('num-in');mark.addEventListener('animationend',()=>mark.classList.remove('num-in'),{once:true})},1100);
}
// Extra pages stay folded in the contents; only one article's are open at a time
function openSubs(parentId){
 for(const x of extras)$('#nav-'+x.id).classList.toggle('open',x.parent.id===parentId);
 for(const l of lessons)if((l.extras||[]).length){const a=$('#nav-'+l.id),on=l.id===parentId;a.classList.toggle('sub-open',on);a.setAttribute('aria-expanded',String(on))}
}
function render(){
 const total=lessons.length,nth=l=>fmt('nth',{n:String(l.index+1).padStart(2,'0'),t:total});
 let prevLevel='';
 $('#lessons').innerHTML=lessons.map(l=>{const head=l.level&&l.level!==prevLevel?'<p class="level-title">'+escapeHTML(l.level)+'</p>':'';prevLevel=l.level;return head+'<a class="lesson'+((l.extras||[]).length?' has-sub':'')+'" id="nav-'+l.id+'" href="#'+l.id+'"><span class="lesson-index" aria-hidden="true"><span>'+(l.index+1)+'</span></span><span class="lesson-title">'+escapeHTML(l.short)+ICON.chev+'</span><span class="requirement"></span></a>'+(l.extras||[]).map((x,i)=>'<a class="lesson-extra'+(i===0?' first':'')+(i===l.extras.length-1?' last':'')+'" id="nav-'+x.id+'" href="#'+x.id+'"><span class="extra-tag">'+escapeHTML(T.extraTag)+'</span><span class="lesson-extra-title">'+escapeHTML(x.short)+'</span></a>').join('')}).join('');
 $('#article-stream').innerHTML=lessons.map(l=>{
  const body=bodyOf(l);
  const speaker=(l.level?'<span>'+escapeHTML(l.level)+'</span>':'')+(l.speaker?'<span>'+escapeHTML(l.speaker)+'</span>':'');
  let head;
  if(l.videoUrl&&l.hero)head='<div class="video-hero"><img src="'+l.hero+'" alt="" width="1280" height="720" decoding="async" loading="lazy"><div class="hero-top"><h2 class="article-title" id="title-'+l.id+'" tabindex="-1">'+escapeHTML(l.title)+'</h2><div class="article-meta"><span>'+nth(l)+'</span>'+speaker+'<span class="article-kind"></span></div></div><a class="hero-link" href="'+l.videoUrl+'" target="_blank" rel="noopener noreferrer" data-play="'+l.id+'" aria-label="'+escapeHTML(fmt('playAria',{d:l.videoDuration}))+'"><span class="hero-play">'+ICON.play+'</span><span class="hero-duration">'+escapeHTML(fmt('heroDuration',{d:l.videoDuration,r:l.readRange}))+'</span></a></div>';
  else if(l.videoUrl)head='<div class="article-head"><a class="article-thumb" href="'+l.videoUrl+'" target="_blank" rel="noopener noreferrer" aria-label="'+escapeHTML(fmt('watchAria',{d:l.videoDuration}))+'"><img src="'+l.thumbnail+'" alt="" width="160" height="90" decoding="async"><span>'+escapeHTML(l.videoDuration)+'</span></a><div class="article-head-copy"><div class="article-meta"><span>'+nth(l)+'</span>'+speaker+'<span>'+escapeHTML(fmt('readMeta',{r:l.readRange}))+'</span><span class="article-kind"></span></div><h2 class="article-title" id="title-'+l.id+'" tabindex="-1">'+escapeHTML(l.title)+'</h2></div></div>';
  else head='<div class="article-head"><div class="article-head-copy"><div class="article-meta"><span>'+nth(l)+'</span>'+speaker+'<span>'+escapeHTML(fmt('readMeta',{r:l.readRange}))+'</span><span class="article-kind"></span></div><h2 class="article-title" id="title-'+l.id+'" tabindex="-1">'+escapeHTML(l.title)+'</h2></div></div>';
  const sources=l.videoUrl?'<a class="video-link text-link" href="'+l.videoUrl+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(l.hero?T.watchOnYouTube:fmt('originalVideo',{d:l.videoDuration}))+ICON.chev+'</a><span class="image-hint">'+escapeHTML(T.imageHint)+'</span>':'<span class="image-hint"></span>';
  const tldr=l.takeaways.length?'<section class="takeaways" aria-label="'+escapeHTML(T.takeawaysAria)+'"><h2><span aria-hidden="true">💡</span> TL;DR</h2><ul>'+l.takeaways.map(t=>'<li>'+formatInline(t)+'</li>').join('')+'</ul></section>':'';
  const toc=l.headings.length?'<section class="article-toc" aria-label="Agenda"><h2>Agenda</h2><nav aria-label="'+escapeHTML(T.sections)+'">'+l.headings.map(h=>'<a href="#'+l.id+'/'+h.id+'">'+escapeHTML(h.title)+'</a>').join('')+'</nav></section>':'';
  const more=l.extras&&l.extras.length?'<section class="extra-links" aria-label="'+escapeHTML(T.extraLinks)+'"><h2>'+escapeHTML(T.extraLinks)+'</h2><nav>'+l.extras.map(x=>'<a href="#'+x.id+'">'+escapeHTML(x.title)+'</a>').join('')+'</nav></section>':'';
  return '<section class="reading-article" id="card-'+l.id+'" data-lesson="'+l.id+'" aria-labelledby="title-'+l.id+'">'+head+'<div class="sources">'+sources+'<button class="complete-btn" type="button" data-complete="'+l.id+'"></button></div>'+tldr+toc+'<article class="prose" id="prose-'+l.id+'">'+body+'</article>'+more+'</section>';
 }).join('')+extras.map(x=>{
  const p=x.parent,source=x.source?'<div class="sources"><a class="video-link text-link" href="'+escapeHTML(x.source)+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(T.source)+ICON.chev+'</a></div>':'';
  const toc=x.headings.length?'<section class="article-toc" aria-label="Agenda"><h2>Agenda</h2><nav aria-label="'+escapeHTML(T.sections)+'">'+x.headings.map(h=>'<a href="#'+x.id+'/'+h.id+'">'+escapeHTML(h.title)+'</a>').join('')+'</nav></section>':'';
  let body=bodyOf(x),lead='';const note=body.match(/^<section class="note">[\s\S]*?<\/section>\s*/);if(note){lead='<div class="prose">'+note[0]+'</div>';body=body.slice(note[0].length)}
  return '<section class="reading-article extra-article" id="card-'+x.id+'" data-lesson="'+x.id+'" aria-labelledby="title-'+x.id+'"><div class="article-head"><div class="article-head-copy"><h2 class="article-title" id="title-'+x.id+'" tabindex="-1">'+escapeHTML(x.title)+'<span class="extra-tag">'+escapeHTML(T.extraTag)+'</span></h2><div class="article-meta"><a class="meta-parent" href="#'+p.id+'">'+escapeHTML(fmt('extraOf',{n:String(p.index+1).padStart(2,'0'),title:p.short}))+'</a><span>'+escapeHTML(fmt('readMeta',{r:x.readRange}))+'</span></div></div></div>'+source+lead+toc+'<article class="prose" id="prose-'+x.id+'">'+body+'</article></section>';
 }).join('');
}
function bodyOf(p){return $('#body-'+p.id).innerHTML.replace(/id="(section-\d+)"/g,'id="'+p.id+'-$1"').replace(/<h2 /g,'<h3 ').replace(/<\/h2>/g,'</h3>')
}
function anchorRange(id,anchorName){
 const headings=all('#prose-'+id+' h3');
 const anchor=headings.find(h=>h.id===id+'-'+anchorName||h.id===anchorName);
 const next=anchor?headings[headings.indexOf(anchor)+1]:headings[0];
 const card=$('#card-'+id),prose=$('#prose-'+id);
 return {anchor,start:anchor?anchor.getBoundingClientRect().top+scrollY:card.getBoundingClientRect().top+scrollY,end:next?next.getBoundingClientRect().top+scrollY:prose.getBoundingClientRect().bottom+scrollY};
}
function readingTop(){const row=$('.progress-shell').getBoundingClientRect().bottom;return (row>0?row:$('.topbar').getBoundingClientRect().bottom)+24}
function capturePosition(){
 if(!activeId||restoring)return;
 const marker=scrollY+readingTop();let anchor='';
 for(const h of all('#prose-'+activeId+' h3'))if(h.getBoundingClientRect().top+scrollY<=marker)anchor=h.id.slice(activeId.length+1);
 const r=anchorRange(activeId,anchor);
 state.positions[activeId]={y:scrollY,anchor,ratio:Math.min(1,Math.max(0,(marker-r.start)/Math.max(1,r.end-r.start)))};
 state.lastRead=activeId;
}
function readingValue(l){
 const r=$('#prose-'+l.id).getBoundingClientRect();
 if(r.bottom<=innerHeight-28)return 100;
 const start=r.top+scrollY-readingTop(),end=r.bottom+scrollY-innerHeight+28;
 return Math.min(99,Math.max(0,Math.floor((scrollY-start)/Math.max(1,end-start)*100)));
}
function processReading(keepPosition){
 if(restoring||!state.roleSelected)return;
 const previous=progress().percent;const newlyRead=[];
 const cards=all('.reading-article');
 const focused=cards.find(el=>{const r=el.getBoundingClientRect();return r.top<=readingTop()+20&&r.bottom>readingTop()+20})||cards.find(el=>el.getBoundingClientRect().bottom>readingTop()+20);
 if(focused){const id=focused.dataset.lesson;if(activeId!==id){activeId=id;history.replaceState(null,'','#'+id);document.title=PAGE_TITLE}}
 // Only visible article bodies count. Jumping to a chapter never completes skipped chapters.
 for(const l of lessons){const r=$('#prose-'+l.id).getBoundingClientRect();if(r.top<innerHeight-60&&r.bottom>readingTop()){const before=state.reading[l.id]||0;state.reading[l.id]=Math.max(before,readingValue(l));if(before<100&&state.reading[l.id]===100)newlyRead.push(l.id)}}
 updateProgress();if(!keepPosition){capturePosition();markRail()}
 for(const id of newlyRead)flashDone(id);
 if(previous<100&&progress().percent===100)celebrate();
 clearTimeout(saveTimer);saveTimer=setTimeout(save,150);
}
function renderRail(){
 const l=pages.get(activeId);if(!l)return;
 const items=[{s:'',t:T.top}].concat(l.headings.map(h=>({s:h.id,t:h.title})));
 $('#toc-rail').innerHTML='<div class="toc-dashes" aria-hidden="true">'+items.map(i=>'<i data-s="'+i.s+'"></i>').join('')+'</div><div class="toc-panel">'+items.map(i=>'<a href="#'+l.id+(i.s?'/'+i.s:'')+'" data-s="'+i.s+'">'+escapeHTML(i.t)+'</a>').join('')+'</div>';
 markRail();
}
function markRail(force){const p=state.positions[activeId],cur=force!==undefined?force:(p?p.anchor:'');all('#toc-rail [data-s]').forEach(e=>e.classList.toggle('on',e.dataset.s===cur))}
function jumpTo(id,section,useSaved=true,afterRestore){
 if(!isPage(id))return;
 capturePosition();clearTimeout(saveTimer);save();
 activeId=id;state.lastRead=id;restoring=true;const version=++restoreVersion;
 stopVideos();
 all('.reading-article').forEach(card=>card.hidden=card.dataset.lesson!==id);
 const page=pages.get(id),lesson=page.parent||page;
 // An extra page leads back to its article; the next button goes on as from that article
 $('#pager').innerHTML=(page.parent?'<a class="previous" href="#'+lesson.id+'">'+ICON.left+escapeHTML(fmt('backTo',{title:lesson.short}))+'</a>':lesson.index>0?'<a class="previous" href="#'+lessons[lesson.index-1].id+'">'+ICON.left+escapeHTML(T.previous)+'</a>':'<span class="previous disabled" aria-disabled="true">'+ICON.left+escapeHTML(T.previous)+'</span>')+(lesson.index<LAST?'<a class="primary" href="#'+lessons[lesson.index+1].id+'">'+escapeHTML(T.next)+ICON.right+'</a>':'<span class="primary disabled" aria-disabled="true">'+escapeHTML(T.last)+'</span>');
 updateProgress();openSubs(lesson.id);renderRail();document.title=PAGE_TITLE;
 $('#sidebar').classList.remove('open');$('#mobile-menu').setAttribute('aria-expanded','false');
 // A finished article reopens at the top; an unfinished one resumes where it was left
 const resume=useSaved&&state.positions[id]&&state.reading[id]!==100;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(version!==restoreVersion)return;
  let y;
  if(section&&/^section-\d+$/.test(section)){
   const target=document.getElementById(id+'-'+section);y=target?target.getBoundingClientRect().top+scrollY-readingTop():0;
  }else if(resume){
   const position=state.positions[id],r=anchorRange(id,position.anchor);y=r.start+(r.end-r.start)*position.ratio-readingTop();
  }else y=id===lessons[0].id?0:$('#card-'+id).getBoundingClientRect().top+scrollY-readingTop();
  scrollTo({top:Math.max(0,y),behavior:'instant'});
  requestAnimationFrame(()=>{if(version===restoreVersion){restoring=false;markRail(section&&/^section-\d+$/.test(section)?section:(resume?state.positions[id].anchor:''));$('#title-'+id).focus({preventScroll:true});save();if(afterRestore)afterRestore();processReading(true)}});
 }));
}
function followHash(initial=false){
 const [id,section]=location.hash.slice(1).split('/');
 if(id==='main'&&activeId){$('#title-'+activeId).focus();return}
 if(id==='finish'&&progress().percent===100){const show=()=>$('#finish').scrollIntoView({behavior:'instant',block:'start'});if(initial)jumpTo(state.lastRead||scoped()[0].id,null,true,show);else show();return}
 const chosen=isPage(id)?id:state.lastRead||scoped()[0].id;
 jumpTo(chosen,initial&&state.positions[chosen]?null:section,true);
}
function showDone(){
 const d=$('#done-dialog');if(!d.showModal||d.open)return;
 // Same content as the finish section at the bottom of the page: one copy to maintain
 d.innerHTML='<button class="close-role" id="close-done" aria-label="'+escapeHTML(T.close)+'">'+ICON.close+'</button><div class="finish in-dialog">'+$('#finish').innerHTML.replace(' id="finish-title"','')+'</div>';
 d.showModal();
}
function celebrate(){
 if(state.celebrated[state.role])return;state.celebrated[state.role]=true;save();
 setTimeout(showDone,matchMedia('(prefers-reduced-motion: reduce)').matches?0:900);
 const canvas=$('#confetti');canvas.dataset.fired='1';
 if(!canvas.getContext||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const ctx=canvas.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1),W=innerWidth,H=innerHeight;
 canvas.width=W*dpr;canvas.height=H*dpr;ctx.scale(dpr,dpr);
 const css=getComputedStyle(document.documentElement),v=n=>css.getPropertyValue(n).trim();
 const colors=[v('--accent'),v('--accent-hover'),v('--tag-bg'),v('--accent-ink'),v('--ink'),v('--ring')].filter(Boolean),parts=[];
 function cannon(x,dir){for(let i=0;i<70;i++){const a=(dir>0?-62:-118)*Math.PI/180+(Math.random()-.5)*.9,v=Math.min(26,H/38)*(.55+Math.random()*.6);parts.push({x,y:H+8,vx:Math.cos(a)*v,vy:Math.sin(a)*v,w:5+Math.random()*5,h:8+Math.random()*7,c:colors[i%colors.length],r:Math.random()*6.28,vr:(Math.random()-.5)*.35,t:Math.random()*6.28,round:i%5===0})}}
 cannon(W*.08,1);cannon(W*.92,-1);
 const start=performance.now(),life=2600;
 (function frame(now){
  const age=now-start;ctx.clearRect(0,0,W,H);
  for(const p of parts){p.vx*=.985;p.vy=p.vy*.985+.42;p.x+=p.vx+Math.sin(p.t+=.12)*.8;p.y+=p.vy;p.r+=p.vr;
   ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,(life-age)/700));ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.scale(1,Math.cos(p.t));ctx.fillStyle=p.c;
   if(p.round){ctx.beginPath();ctx.arc(0,0,p.w/2,0,6.28);ctx.fill()}else ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.restore()}
  if(age<life)requestAnimationFrame(frame);else ctx.clearRect(0,0,W,H);
 })(start);
}
function openRole(){
 if(!PATHS)return;
 $('#close-role').hidden=!state.roleSelected;
 all('[data-role]').forEach(b=>b.setAttribute('aria-pressed',String(state.roleSelected&&b.dataset.role===state.role)));
 const mins=list=>{const m=list.reduce((a,l)=>a+Number(l.readRange),0);return m>=60?fmt('hours',{h:Math.floor(m/60)})+(m%60?' '+fmt('minutes',{m:m%60}):''):fmt('minutes',{m})};
 for(const p of PATHS){const list=scoped(p.id),meta=$('[data-role-meta="'+p.id+'"]');if(meta)meta.textContent=fmt('pathMeta',{n:list.length,time:mins(list)})}
 $('#role-dialog').showModal();$('#role-title').focus();
}
if(PATHS){
 $('#close-role').addEventListener('click',()=>$('#role-dialog').close());
 $('#role-dialog').addEventListener('cancel',e=>{if(!state.roleSelected)e.preventDefault()});
 all('[data-role]').forEach(b=>b.addEventListener('click',()=>{
  const first=!state.roleSelected,explicit=isPage(location.hash.slice(1).split('/')[0]);
  capturePosition();state.role=b.dataset.role;state.roleSelected=true;updateProgress();save();$('#role-dialog').close();
  if(first&&!explicit){const id=scoped()[0].id;history.replaceState(null,'','#'+id);jumpTo(id,null,false)}
  if(progress().percent===100)celebrate();
 }));
 const change=$('#change-path');if(change)change.addEventListener('click',openRole);
}
$('#main').addEventListener('click',event=>{
 const link=event.target.closest('a');if(!link||!link.hash||link.target==='_blank'||event.metaKey||event.ctrlKey||event.shiftKey)return;
 const [id,section]=link.hash.slice(1).split('/');if(!isPage(id))return;
 event.preventDefault();history.pushState(null,'',link.hash);jumpTo(id,section,false);
});
$('#lessons').addEventListener('click',event=>{
 const link=event.target.closest('a');if(!link||event.metaKey||event.ctrlKey||event.shiftKey)return;
 event.preventDefault();const id=link.hash.slice(1);
 // Already on this article and it has extra pages: another click only folds or unfolds them.
 // The chevron does the same from anywhere, without leaving the page being read
 if(link.classList.contains('has-sub')&&(event.target.closest('.chev')||id===activeId)){openSubs(link.classList.contains('sub-open')?null:id);return}
 history.pushState(null,'',link.hash);jumpTo(id,null,true);
});
$('#done-dialog').addEventListener('click',event=>{if(event.target===event.currentTarget||event.target.closest('#close-done'))event.currentTarget.close()});
$('#toc-rail').addEventListener('click',event=>{
 const link=event.target.closest('a');if(!link||event.metaKey||event.ctrlKey||event.shiftKey)return;
 event.preventDefault();const [id,section]=link.hash.slice(1).split('/');history.pushState(null,'',link.hash);jumpTo(id,section||null,false);
});
$('#mobile-menu').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#mobile-menu').setAttribute('aria-expanded',String(open))});
addEventListener('scroll',()=>{if(restoring||scrollFrame)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;processReading()})},{passive:true});
addEventListener('hashchange',()=>followHash());addEventListener('popstate',()=>followHash());
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
function paintTheme(){const dark=document.documentElement.dataset.theme==='dark',btn=$('#theme-toggle'),label=dark?T.toLight:T.toDark;btn.setAttribute('aria-label',label);btn.title=label}
$('#theme-toggle').addEventListener('click',event=>{
 const root=document.documentElement,next=root.dataset.theme==='dark'?'light':'dark';
 const apply=()=>{root.dataset.theme=next;try{localStorage.setItem('articles-hub-theme',next)}catch(e){}paintTheme()};
 if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){apply();return}
 const r=event.currentTarget.getBoundingClientRect(),keyboard=event.clientX===0&&event.clientY===0;
 root.style.setProperty('--theme-x',(keyboard?r.left+r.width/2:event.clientX)+'px');root.style.setProperty('--theme-y',(keyboard?r.top+r.height/2:event.clientY)+'px');
 document.startViewTransition(apply);
});
paintTheme();
render();followHash(true);if(!state.roleSelected)openRole();
// Custom scrollbar: display and drag only, scrolling stays native. Starts below the top bar.
(()=>{
 const bar=$('#scrollbar');if(!bar||!bar.firstElementChild||typeof requestAnimationFrame!=='function')return;
 const thumb=bar.firstElementChild;let raf=0;
 const size=()=>{const H=document.documentElement.scrollHeight,vh=innerHeight,trackH=bar.clientHeight||1;return {H,vh,trackH,thumbH:Math.max(36,trackH*vh/H)}};
 const paint=()=>{raf=0;const m=size();bar.hidden=m.H<=m.vh+1;if(bar.hidden)return;thumb.style.height=m.thumbH+'px';thumb.style.top=(m.trackH-m.thumbH)*(scrollY/Math.max(1,m.H-m.vh))+'px'};
 const queue=()=>{if(!raf)raf=requestAnimationFrame(paint)};
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);
 if(typeof ResizeObserver==='function')new ResizeObserver(queue).observe(document.body);
 let drag=null;
 thumb.addEventListener('pointerdown',e=>{e.preventDefault();drag={y:e.clientY,top:scrollY};thumb.setPointerCapture(e.pointerId);bar.classList.add('dragging')});
 thumb.addEventListener('pointermove',e=>{if(!drag)return;const m=size();scrollTo({top:drag.top+(e.clientY-drag.y)*(m.H-m.vh)/Math.max(1,m.trackH-m.thumbH),behavior:'instant'})});
 const end=()=>{drag=null;bar.classList.remove('dragging')};thumb.addEventListener('pointerup',end);thumb.addEventListener('pointercancel',end);
 bar.addEventListener('pointerdown',e=>{if(e.target!==bar)return;const r=thumb.getBoundingClientRect();scrollBy({top:(e.clientY<r.top?-1:1)*innerHeight*.9,behavior:'smooth'})});
 queue();
})();
// Clicking the cover plays the video in place (YouTube embed). Cmd/Ctrl-click, or the link below it, opens YouTube.
const YT='https://www.youtube-nocookie.com',VIDEO_KEY='articles-hub-video:'+course.id;
let videoAt={},videoSaved=0;
try{const v=JSON.parse(localStorage.getItem(VIDEO_KEY)||'{}');for(const [id,t] of Object.entries(v))if(validIds.has(id)&&Number.isFinite(t)&&t>0&&t<86400)videoAt[id]=Math.floor(t)}catch(e){}
addEventListener('message',e=>{
 if(e.origin!==YT||typeof e.data!=='string')return;
 const f=all('.video-hero iframe').find(x=>x.contentWindow===e.source);if(!f)return;
 let d;try{d=JSON.parse(e.data)}catch(err){return}
 const info=d&&d.info,t=info&&info.currentTime;if(!Number.isFinite(t)||t<0||t>86400)return;
 const id=f.dataset.lesson,total=Number.isFinite(info.duration)&&info.duration>0?info.duration:f._duration;if(total)f._duration=total;
 videoAt[id]=total&&t>total-15?0:Math.floor(t);  // near the end: start over next time
 if(Math.abs(videoAt[id]-videoSaved)>=5||videoAt[id]===0){videoSaved=videoAt[id];try{localStorage.setItem(VIDEO_KEY,JSON.stringify(videoAt))}catch(err){}}
});
function stopVideos(){try{localStorage.setItem(VIDEO_KEY,JSON.stringify(videoAt))}catch(e){}all('.video-hero.playing').forEach(h=>{const f=h.querySelector('iframe');if(f)f.remove();h.classList.remove('playing')})}
document.addEventListener('click',e=>{
 const link=e.target.closest&&e.target.closest('.hero-link[data-play]');if(!link||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;
 const l=lessons.find(x=>x.id===link.dataset.play),m=l&&/[?&]v=([\w-]{11})/.exec(l.videoUrl);if(!m)return;
 e.preventDefault();stopVideos();
 const f=document.createElement('iframe');
 const at=videoAt[l.id]||0;
 f.src=YT+'/embed/'+m[1]+'?autoplay=1&rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin)+(at>5?'&start='+at:'');
 f.dataset.lesson=l.id;
 // ask the player to post its position back, to remember where the viewer stopped
 f.addEventListener('load',()=>{try{f.contentWindow.postMessage(JSON.stringify({event:'listening',id:l.id,channel:'widget'}),YT)}catch(e){}});f.title=l.title;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';
 const hero=link.closest('.video-hero');hero.classList.add('playing');hero.appendChild(f);
});
// People who watched the video can mark the article complete without scrolling
const beforeComplete={};
document.addEventListener('click',e=>{
 const btn=e.target.closest&&e.target.closest('.complete-btn');if(!btn||!state.roleSelected)return;
 const id=btn.dataset.complete,previous=progress().percent;if(!validIds.has(id))return;
 if(state.reading[id]===100){
  // Second click undoes it: back to the progress before the click, or 0 if it was read by scrolling
  state.reading[id]=beforeComplete[id]||0;delete beforeComplete[id];updateProgress();save();return;
 }
 beforeComplete[id]=state.reading[id]||0;state.reading[id]=100;updateProgress();save();
 flashDone(id);
 if(previous<100&&progress().percent===100)celebrate();
});
// Local mode: when the page is served by scripts/serve.py, it can add videos and edit the contents.
// On a static host (GitHub Pages) /api/status does not exist and the page stays read-only.
const LINK_RE=/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})|^https:\/\/(?:www\.|m\.)?youtube\.com\/(?:playlist|watch)\?(?:[^#]*&)?list=([\w-]{10,64})/;
async function api(path,body){
 const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 let data={};try{data=await r.json()}catch(e){}
 if(!r.ok)throw new Error(data.error||('HTTP '+r.status));return data;
}
function toast(text){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=text;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2600)}
(()=>{
 const open=$('#add-video'),d=$('#add-dialog');if(!d||!d.showModal)return;
 const input=$('#add-links'),preview=$('#add-preview'),error=$('#add-error'),start=$('#add-start'),list=$('#add-jobs'),note=$('#add-note');
 let local=false,poll=0,seenDone=null,lastJobs=[];
 const openAdd=()=>{d.showModal();if(local){input.focus();refresh()}};
 if(open)open.addEventListener('click',openAdd);
 d.addEventListener('click',e=>{if(e.target===d||e.target.closest('#close-add'))d.close()});
 const parse=()=>{const good=[],bad=[];for(const raw of input.value.split(/[\s,]+/)){if(!raw)continue;const m=LINK_RE.exec(raw);if(m)good.push({raw,id:m[1]});else bad.push(raw)}return {good,bad}};
 const update=()=>{const {good,bad}=parse();
  preview.innerHTML=good.filter(g=>g.id).map(g=>'<img src="https://i.ytimg.com/vi/'+g.id+'/mqdefault.jpg" alt="" width="320" height="180" loading="lazy">').join('');
  error.hidden=!bad.length;error.textContent=bad.length?fmt('addInvalid',{links:bad.join(' ')}):'';start.disabled=!good.length};
 const elapsed=t=>{const s=Math.max(0,Math.floor(Date.now()/1000-t));return fmt('elapsed',{m:Math.floor(s/60),s:s%60})};
 function paint(jobs){
  list.innerHTML=jobs.slice().reverse().map(j=>{const failed=j.status==='failed',stage=failed?'failed':j.stage,active=j.status==='running';
   const waiting=active&&j.prompt,label=waiting?T.stage_wait:(T['stage_'+stage]||stage);
   const manual=waiting?'<div class="job-manual"><p>'+escapeHTML(T.manualHint)+'</p><pre class="add-prompt">'+escapeHTML(j.prompt)+'</pre><button class="previous job-copy" type="button" data-copy="'+escapeHTML(j.id)+'">'+escapeHTML(T.copy)+'</button>'+(j.problems?'<p class="job-error">'+escapeHTML(T.checkProblems)+'\n'+escapeHTML(j.problems)+'</p>':'')+'</div>':'';
   return '<li class="job '+escapeHTML(stage)+'"><span class="job-title">'+escapeHTML(j.title||j.url)+'</span><span class="job-stage">'+escapeHTML(label)+(active?' · '+escapeHTML(elapsed(j.stageStarted)):'')+'</span>'+(failed&&j.error?'<span class="job-error">'+escapeHTML(j.error)+'</span>':'')+manual+'</li>'}).join('');
  lastJobs=jobs;
 }
 async function refresh(){
  try{const s=await api('api/status');paint(s.jobs);
   const done=s.jobs.filter(j=>j.status==='done').length;
   if(seenDone===null)seenDone=done;
   if(done>seenDone){try{sessionStorage.setItem('ytah-toast','1')}catch(e){}location.reload();return}
   const busy=s.jobs.some(j=>j.status==='queued'||j.status==='running');
   clearTimeout(poll);if(busy||d.open)poll=setTimeout(refresh,busy?2000:5000);
  }catch(e){}
 }
 start.addEventListener('click',async()=>{
  const {good}=parse();if(!good.length)return;start.disabled=true;
  try{const r=await api('api/add',{links:good.map(g=>g.raw)});input.value='';update();
   note.hidden=false;note.textContent=[r.added?fmt('addAdded',{n:r.added}):'',r.skipped?fmt('addSkipped',{n:r.skipped}):''].filter(Boolean).join('，');refresh();
  }catch(e){error.hidden=false;error.textContent=fmt('saveFailed',{error:e.message});start.disabled=false}
 });
 input.addEventListener('input',update);
 list.addEventListener('click',async e=>{const b=e.target.closest('[data-copy]');if(!b)return;const j=lastJobs.find(x=>x.id===b.dataset.copy);if(!j||!j.prompt)return;try{await navigator.clipboard.writeText(j.prompt);b.textContent=T.copied}catch(err){const pre=b.previousElementSibling,r=document.createRange();r.selectNodeContents(pre);const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}});
 try{if(sessionStorage.getItem('ytah-toast')){sessionStorage.removeItem('ytah-toast');setTimeout(()=>toast(T.addedToast),400)}}catch(e){}
 api('api/status').then(s=>{
  if(!s||!s.stages)return;local=true;$('#add-local').hidden=false;$('#add-static').hidden=true;
  if(s.jobs.some(j=>j.status==='queued'||j.status==='running'))refresh();
  editableContents();
 }).catch(()=>{});
 update();
})();
// Contents editing (local mode only): drag to reorder, ⋯ to rename or remove. Every change saves at once.
function editableContents(){
 const nav=$('#lessons'),add=$('#lessons-add'),hint=$('#lessons-hint');
 nav.classList.add('editable');if(add){add.hidden=false;add.addEventListener('click',()=>$('#add-video').click())}if(hint)hint.hidden=false;
 const dots='<svg class="icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="16" cy="10" r="1.6"/></svg>';
 const grip='<svg class="icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="7" cy="5" r="1.4"/><circle cx="13" cy="5" r="1.4"/><circle cx="7" cy="10" r="1.4"/><circle cx="13" cy="10" r="1.4"/><circle cx="7" cy="15" r="1.4"/><circle cx="13" cy="15" r="1.4"/></svg>';
 for(const l of lessons){const row=$('#nav-'+l.id);row.dataset.dir=l.dir;
  row.insertAdjacentHTML('afterbegin','<span class="grip" title="'+escapeHTML(T.dragHandle)+'" aria-hidden="true">'+grip+'</span>');
  row.insertAdjacentHTML('beforeend','<button class="row-more" type="button" aria-label="'+escapeHTML(T.more)+'" aria-haspopup="menu">'+dots+'</button>')}
 let dragging=null,menu=null;
 const save=async body=>{toast(T.saving);try{await api('api/lessons',body);try{sessionStorage.setItem('ytah-saved',T.savedEdit)}catch(e){}location.reload()}catch(e){toast(fmt('saveFailed',{error:e.message}))}};
 // Drag by the grip with pointer events (works with mouse, pen and touch); the row follows the pointer, release saves.
 const currentOrder=()=>[...nav.querySelectorAll('.lesson')].map(r=>r.dataset.dir);
 const saveIfChanged=()=>{const order=currentOrder();if(order.join('|')!==lessons.map(l=>l.dir).join('|'))save({order})};
 nav.addEventListener('pointerdown',e=>{
  const g=e.target.closest('.grip');if(!g||e.button)return;e.preventDefault();
  const row=g.closest('.lesson');dragging=row;row.classList.add('dragging');try{g.setPointerCapture(e.pointerId)}catch(err){}
  const move=ev=>{const after=[...nav.querySelectorAll('.lesson')].filter(r=>r!==row).find(r=>{const b=r.getBoundingClientRect();return ev.clientY<b.top+b.height/2});if(after!==row.nextElementSibling)nav.insertBefore(row,after||null)};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);row.classList.remove('dragging');dragging=null;saveIfChanged()};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
 });
 nav.addEventListener('click',e=>{if(e.target.closest('.grip')){e.preventDefault();e.stopPropagation()}},true);
 const closeMenu=()=>{if(menu){menu.remove();menu=null}};
 document.addEventListener('click',e=>{if(menu&&!e.target.closest('.row-menu')&&!e.target.closest('.row-more'))closeMenu()});
 nav.addEventListener('click',e=>{
  const more=e.target.closest('.row-more');if(!more)return;e.preventDefault();e.stopPropagation();closeMenu();
  const row=more.closest('.lesson'),l=lessons.find(x=>x.dir===row.dataset.dir);
  menu=document.createElement('div');menu.className='row-menu';menu.setAttribute('role','menu');
  const idx=lessons.indexOf(l);
  menu.innerHTML=(idx>0?'<button type="button" role="menuitem" data-act="up">'+escapeHTML(T.moveUp)+'</button>':'')+(idx<LAST?'<button type="button" role="menuitem" data-act="down">'+escapeHTML(T.moveDown)+'</button>':'')+'<button type="button" role="menuitem" data-act="rename">'+escapeHTML(T.rename)+'</button><button type="button" role="menuitem" data-act="remove" class="danger">'+escapeHTML(T.remove)+'</button>';
  row.appendChild(menu);menu.querySelector('button').focus();
  menu.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();const act=ev.target.closest('[data-act]');if(!act)return;closeMenu();
   if(act.dataset.act==='up'||act.dataset.act==='down'){const order=lessons.map(x=>x.dir),i=order.indexOf(l.dir),j=act.dataset.act==='up'?i-1:i+1;[order[i],order[j]]=[order[j],order[i]];save({order});return}
   if(act.dataset.act==='remove'){if(confirm(fmt('removeConfirm',{title:l.title})))save({remove:l.dir});return}
   const title=row.querySelector('.lesson-title'),input=document.createElement('input');input.className='rename-input';input.value=l.short;input.maxLength=40;
   title.replaceWith(input);input.focus();input.select();
   const done=commit=>{if(input._done)return;input._done=true;const v=input.value.trim();if(commit&&v&&v!==l.short)save({rename:l.dir,short:v});else input.replaceWith(title)};
   input.addEventListener('keydown',k=>{if(k.key==='Enter'){k.preventDefault();done(true)}if(k.key==='Escape'){k.preventDefault();done(false)}});
   input.addEventListener('blur',()=>done(true));input.addEventListener('click',k=>{k.preventDefault();k.stopPropagation()});
  });
 },true);
 try{const msg=sessionStorage.getItem('ytah-saved');if(msg!==null){sessionStorage.removeItem('ytah-saved');setTimeout(()=>toast(msg),300)}}catch(e){}
}

// Search: titles, section headings, takeaways and article text, all in this page. Title hits first, then headings, then text.
// Choosing a result opens the article at the matching paragraph and marks the words there.
let searchIndex=null;
function buildSearchIndex(){
 searchIndex=[];
 for(const l of pages.values()){
  searchIndex.push({l,section:'',heading:'',kind:0,text:l.title+(l.short!==l.title?' · '+l.short:''),el:$('#title-'+l.id)});
  const tips=all('#card-'+l.id+' .takeaways li');
  l.takeaways.forEach((t,n)=>searchIndex.push({l,section:'',heading:'TL;DR',kind:2,text:t.replace(/`/g,''),el:tips[n]}));
  let section='',heading='';
  for(const el of $('#prose-'+l.id).children){
   const text=el.textContent.replace(/\s+/g,' ').trim();if(!text)continue;
   if(el.tagName==='H3'){section=el.id.slice(l.id.length+1);heading=text;searchIndex.push({l,section,heading,kind:1,text,el})}
   else searchIndex.push({l,section,heading,kind:2,text,el});
  }
 }
}
const SEARCH_LIMIT=30,PER_ARTICLE=4;
const searchTerms=query=>query.toLowerCase().split(/\s+/).filter(Boolean);
function searchFor(query){
 const terms=searchTerms(query);if(!terms.length)return {groups:[],total:0,shown:0};
 if(!searchIndex)buildSearchIndex();
 const hits=searchIndex.filter(e=>{const hay=e.text.toLowerCase();return terms.every(t=>hay.includes(t))});
 const byLesson=new Map();
 for(const h of hits){if(!byLesson.has(h.l.id))byLesson.set(h.l.id,[]);byLesson.get(h.l.id).push(h)}
 const groups=[...byLesson.values()].map(list=>list.sort((a,b)=>a.kind-b.kind)).sort((a,b)=>a[0].kind-b[0].kind||a[0].l.index-b[0].l.index);
 let shown=0;const out=[];
 for(const list of groups){if(shown>=SEARCH_LIMIT)break;const take=list.slice(0,Math.min(PER_ARTICLE,SEARCH_LIMIT-shown));shown+=take.length;out.push(take)}
 return {groups:out,total:hits.length,shown};
}
// Where the terms occur in a text, as sorted, non-overlapping [from,to) ranges.
function termRanges(text,terms){
 const low=text.toLowerCase(),ranges=[];
 for(const t of terms){let i=0;while((i=low.indexOf(t,i))>=0){ranges.push([i,i+t.length]);i+=t.length}}
 ranges.sort((x,y)=>x[0]-y[0]);const out=[];
 for(const [f,t] of ranges){const last=out[out.length-1];if(last&&f<last[1])last[1]=Math.max(last[1],t);else out.push([f,t])}
 return out;
}
function snippet(text,terms){
 const at=Math.max(0,text.toLowerCase().indexOf(terms[0]));
 const start=Math.max(0,at-24),end=Math.min(text.length,at+terms[0].length+60),part=text.slice(start,end);
 let html=start?'…':'',pos=0;
 for(const [f,t] of termRanges(part,terms)){html+=escapeHTML(part.slice(pos,f))+'<mark>'+escapeHTML(part.slice(f,t))+'</mark>';pos=t}
 return html+escapeHTML(part.slice(pos))+(end<text.length?'…':'');
}
function clearSearchMarks(){
 all('mark.search-mark').forEach(m=>{const p=m.parentNode;m.replaceWith(document.createTextNode(m.textContent));p.normalize()});
 all('.search-target').forEach(el=>el.classList.remove('search-target'));
}
// Wrap the terms in <mark> inside one element, text node by text node (never through innerHTML).
function markTerms(el,terms){
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];
 while(walker.nextNode())nodes.push(walker.currentNode);
 for(const node of nodes){
  const text=node.nodeValue,ranges=termRanges(text,terms);if(!ranges.length)continue;
  const frag=document.createDocumentFragment();let pos=0;
  for(const [f,t] of ranges){frag.append(text.slice(pos,f));const m=document.createElement('mark');m.className='search-mark';m.textContent=text.slice(f,t);frag.append(m);pos=t}
  frag.append(text.slice(pos));node.replaceWith(frag);
 }
}
function openHit(h,terms){
 const href='#'+h.l.id+(h.section?'/'+h.section:'');
 if(location.hash!==href)history.pushState(null,'',href);
 clearSearchMarks();
 jumpTo(h.l.id,h.section||null,false,()=>{
  if(!h.el||!h.el.isConnected)return;
  markTerms(h.el,terms);
  // A heading or title flash is enough; a paragraph also gets centred a third of the way down the screen.
  h.el.classList.remove('search-target');void h.el.offsetWidth;h.el.classList.add('search-target');
  if(h.kind!==0)scrollTo({top:Math.max(0,h.el.getBoundingClientRect().top+scrollY-Math.max(readingTop(),innerHeight*.3)),behavior:'instant'});
 });
}
(function(){
 const d=$('#search-dialog'),input=$('#search-input'),box=$('#search-results'),status=$('#search-status'),open=$('#search-open');
 if(!d||!d.showModal)return;
 let active=0,flat=[],picked={query:'',index:0};
 const items=()=>[...box.querySelectorAll('.search-hit')];
 const mark=i=>{const list=items();if(!list.length)return;active=(i+list.length)%list.length;list.forEach((a,n)=>a.setAttribute('aria-selected',String(n===active)));list[active].scrollIntoView({block:'nearest'});input.setAttribute('aria-activedescendant',list[active].id)};
 const show=()=>{
  const q=input.value.trim(),terms=searchTerms(q),r=searchFor(q);flat=[];
  box.innerHTML=r.groups.map(list=>{const l=list[0].l;
   return '<div class="search-group" role="group" aria-label="'+escapeHTML(l.short)+'"><p class="search-article">'+escapeHTML(l.short)+(l.level?'<span>'+escapeHTML(l.level)+'</span>':'')+'</p>'+
    list.map(h=>{const i=flat.push(h)-1;return '<a class="search-hit" role="option" id="hit-'+i+'" data-hit="'+i+'" href="#'+l.id+(h.section?'/'+h.section:'')+'">'+
     (h.kind===0?'<strong>'+snippet(h.text,terms)+'</strong>':(h.heading?'<span class="search-section">'+(h.kind===1?snippet(h.heading,terms):escapeHTML(h.heading))+'</span>':'')+(h.kind===2?'<span class="search-text">'+snippet(h.text,terms)+'</span>':''))+'</a>'}).join('')+'</div>'}).join('');
  status.textContent=!q?'':!r.total?fmt('searchEmpty',{q}):r.total>r.shown?fmt('searchMore',{n:r.total-r.shown}):fmt('searchCount',{n:r.total});
  input.removeAttribute('aria-activedescendant');mark(q&&q===picked.query?picked.index:0);
 };
 // Reopening keeps the last query and selects the result read last, so the next one is one arrow key away.
 const openSearch=()=>{if(d.open||all('dialog[open]').length)return;d.showModal();input.select();show()};
 const go=a=>{const i=Number(a.dataset.hit),h=flat[i];if(!h)return;picked={query:input.value.trim(),index:i};d.close();openHit(h,searchTerms(input.value))};
 if(open)open.addEventListener('click',openSearch);
 input.addEventListener('input',show);
 input.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();mark(active+(e.key==='ArrowDown'?1:-1))}
  else if(e.key==='Enter'){const a=items()[active];if(a){e.preventDefault();go(a)}}
 });
 box.addEventListener('click',e=>{const a=e.target.closest('.search-hit');if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();go(a)}});
 d.addEventListener('click',e=>{if(e.target===d)d.close()});
 document.addEventListener('keydown',e=>{
  const typing=e.target&&e.target.closest&&e.target.closest('input,textarea,[contenteditable="true"]');
  if((e.key==='k'||e.key==='K')&&(e.metaKey||e.ctrlKey)){e.preventDefault();openSearch()}
  else if(e.key==='/'&&!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();openSearch()}
  else if(e.key==='Escape'&&!d.open&&$('mark.search-mark'))clearSearchMarks();
 });
})();
// Prompt cards: the icon copies the prompt and turns into a check for a moment; long prompts fold and unfold.
document.addEventListener('click',async e=>{
 const copy=e.target.closest&&e.target.closest('.prompt-copy');
 if(copy){
  const pre=copy.closest('.prompt-card').querySelector('pre');
  try{await navigator.clipboard.writeText(pre.textContent)}catch(err){const r=document.createRange();r.selectNodeContents(pre);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);return}
  copy.classList.add('copied');copy.setAttribute('aria-label',T.promptCopied);clearTimeout(copy._t);
  copy._t=setTimeout(()=>{copy.classList.remove('copied');copy.setAttribute('aria-label',T.copyPrompt)},1600);return;
 }
 const toggle=e.target.closest&&e.target.closest('.prompt-toggle');if(!toggle)return;
 const card=toggle.closest('.prompt-card'),open=card.classList.toggle('open');
 toggle.setAttribute('aria-expanded',String(open));toggle.querySelector('span').textContent=open?T.showLess:T.showFull;
 if(!open&&card.getBoundingClientRect().top<readingTop())scrollTo({top:card.getBoundingClientRect().top+scrollY-readingTop(),behavior:'instant'});
});
