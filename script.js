'use strict';
const data = window.GEO_CONTENT || {};
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};

document.title = data.meta.title + ' — Геодезист';
document.querySelector('meta[name=description]').content = data.meta.description;
$('profileName').textContent = data.profile.name;
$('profileRole').textContent = data.profile.role;
$('aboutText').textContent = data.profile.about;
$('year').textContent = new Date().getFullYear();
for (const skill of data.skills) {
  const li = make('li', '', skill.title);
  li.title = skill.text;
  $('skillsList').append(li);
}
for (const instrument of data.instruments) {
  const models = make('dd');
  instrument.models.split(', ').forEach((model, i) => {
    if (i) models.append(', ');
    models.append(make('span', 'model', model));
  });
  $('instrumentsList').append(make('dt','',instrument.title), models);
}
for (const name of data.software) $('softwareList').append(make('li','',name));
$('usefulLink').textContent = data.usefulLink.label;
$('usefulLink').href = data.usefulLink.href;
const contactNames = {telegram:'Telegram',email:'Почта',phone:'Телефон',youtube:'YouTube',vk:'VK'};
for (const contact of data.contacts) {
  const a = make('a');
  a.href = contact.href;
  if (contact.external) { a.target='_blank'; a.rel='noopener noreferrer'; }
  a.append(make('span','contact-label',contactNames[contact.key] || contact.label), make('span','contact-value',contact.value));
  $('contactsGrid').append(a);
}

const bar = document.querySelector('.topbar');
function measureBar() {
  document.documentElement.style.setProperty('--bar-height', bar.offsetHeight + 'px');
}
measureBar();
if ('ResizeObserver' in window) new ResizeObserver(measureBar).observe(bar);
else window.addEventListener('resize',measureBar);

const FEED_DELAY = 8000;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const photos = [];
const carousels = [];
function createProject(project, projectIndex) {
  const article = make('article','project');
  const media = make('div','project-media');
  const track = make('div','photo-track');
  track.setAttribute('aria-label',project.title);
  const localPhotos = [];
  let current = 0;
  // The frame must keep its height when a portrait replaces a landscape.
  if (project.frameRatio || project.coverRatio) {
    track.style.setProperty('--ratio', project.frameRatio || project.coverRatio);
  }
  project.images.forEach((src, index) => {
    const title = project.captions?.[index] || project.title;
    const photo = {src, title, index, projectIndex, absoluteIndex:photos.length};
    photos.push(photo); localPhotos.push(photo);
    const slide = make('button','photo-slide');
    slide.type = 'button';
    slide.setAttribute('aria-label', 'Открыть фото ' + (index + 1) + ': ' + title);
    const image = make('img');
    photo.image = image;
    image.alt = title + ' — фото ' + (index + 1);
    // Every carousel advances, including those outside the viewport.
    image.loading = 'eager';
    image.decoding = projectIndex === 0 ? 'sync' : 'async';
    if (projectIndex === 0 && index === 0) image.fetchPriority = 'high';
    image.src = src;
    image.draggable = false;
    slide.append(image);
    slide.addEventListener('click', () => openViewer(photo.absoluteIndex, slide));
    track.append(slide);
  });
  media.append(track);
  article.append(media);
  let dots = [], prev, next, count;
  const total = localPhotos.length;
  const setStatus = index => {
    current = Math.max(0, Math.min(total - 1, index));
    if (count) count.textContent = (current + 1) + ' / ' + total;
    if (prev) prev.disabled = current === 0;
    if (next) next.disabled = current === total - 1;
    dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===current)));
  };
  // Untouched carousels share the same eight-second deadlines, regardless of
  // viewport position. Manual navigation resets only the affected carousel.
  let timer, paused = reducedMotion.matches, commandedIndex = null;
  const held = new Set();
  const canPlay = () => total > 1 && !paused && !held.size &&
    !document.hidden && !$('viewer').open && !document.body.classList.contains('viewer-open');
  function stop() {
    clearTimeout(timer);
    timer = undefined;
  }
  function restart(from = performance.now()) {
    stop();
    if (!canPlay()) return;
    const deadline = from + FEED_DELAY;
    timer = setTimeout(() => {
      if (!canPlay()) return;
      const upcoming = localPhotos[(current + 1) % total].image;
      if (!localPhotos[current].image.complete || !upcoming.complete) {
        // A slow connection must not skip images that are still loading.
        restart();
        return;
      }
      const nextIndex = (current + 1) % total;
      scrollTo(nextIndex, nextIndex === 0 && total > 2, false);
      restart(deadline);
    }, Math.max(0, deadline - performance.now()));
  }
  const scrollTo = (index, instant = false, reset = true) => {
    if (index < 0 || index >= total) return;
    if (track.scrollWidth > track.clientWidth) {
      commandedIndex = index;
      track.scrollTo({left:track.clientWidth*index,behavior:instant || reducedMotion.matches ? 'instant' : 'smooth'});
    }
    setStatus(index);
    if (reset) restart();
  };
  if (total > 1) {
    count = make('div','photo-count');
    count.setAttribute('aria-hidden','true');
    prev = make('button','gallery-arrow prev','‹');
    next = make('button','gallery-arrow next','›');
    prev.type=next.type='button';
    prev.setAttribute('aria-label','Предыдущее фото');
    next.setAttribute('aria-label','Следующее фото');
    prev.addEventListener('click',()=>scrollTo(current-1));
    next.addEventListener('click',()=>scrollTo(current+1));
    media.append(count);
    const dotBar=make('div','gallery-dots');
    dotBar.setAttribute('aria-label','Выбор фотографии');
    dotBar.append(prev);
    dots=localPhotos.map((_,i)=>{
      const dot=make('button','gallery-dot');
      dot.type='button';
      dot.setAttribute('aria-label','Фото '+(i+1)+' из '+total);
      dot.addEventListener('click',()=>scrollTo(i));
      dotBar.append(dot);
      return dot;
    });
    const toggle=make('button','gallery-toggle');
    toggle.type='button';
    function showMode() {
      const label = paused ? 'Включить автосмену фото' : 'Приостановить автосмену фото';
      toggle.title=label;
      toggle.setAttribute('aria-label', label);
      toggle.classList.toggle('paused',paused);
    }
    function setPaused(value) {
      paused=value;
      showMode();
      restart();
    }
    showMode();
    toggle.addEventListener('click',()=>setPaused(!paused));
    reducedMotion.addEventListener('change',e=>setPaused(e.matches));
    dotBar.append(next,toggle);
    article.append(dotBar);
    setStatus(0);
    article.addEventListener('pointerdown', e=>{
      if (track.contains(e.target)) commandedIndex = null;
      held.add(e.pointerId);
      stop();
    });
    function release(e) {
      if (held.delete(e.pointerId)) restart();
    }
    window.addEventListener('pointerup',release,true);
    window.addEventListener('pointercancel',release,true);
    window.addEventListener('blur',()=>{if (held.size) {held.clear(); restart();}});
    track.addEventListener('wheel',e=>{
      if (Math.abs(e.deltaX)>0 || e.shiftKey) {commandedIndex=null; restart();}
    },{passive:true});
    track.addEventListener('keydown',()=>{commandedIndex=null; restart();});
    track.addEventListener('scroll',()=> {
      if (!track.clientWidth) return;
      if (commandedIndex !== null) {
        if (Math.abs(track.scrollLeft - track.clientWidth*commandedIndex) < 2) {
          commandedIndex = null;
        }
        // Programmatic motion must not desynchronize untouched carousels.
        return;
      }
      setStatus(Math.round(track.scrollLeft/track.clientWidth));
      restart();
    },{passive:true});
    let lastWidth=0;
    if ('ResizeObserver' in window) {
      new ResizeObserver(()=>{
        const width=track.clientWidth;
        if(width && lastWidth && width!==lastWidth) scrollTo(current,true,false);
        lastWidth=width;
      }).observe(track);
    }
  }

  const body=make('div','project-body');
  body.append(make('h3','',project.title));
  if (project.location) body.append(make('p','location',project.location));
  if (project.task) body.append(make('p','task',project.task));
  article.append(body);
  carousels.push({scrollTo,track,stop,restart});
  $(projectIndex === 0 ? 'featured' : 'projectGrid').append(article);
}
data.projects.forEach(createProject);
const stopFeed = () => carousels.forEach(c=>c.stop());
const restartFeed = () => {
  const started = performance.now();
  carousels.forEach(c=>c.restart(started));
};
restartFeed();
document.addEventListener('visibilitychange',()=>document.hidden ? stopFeed() : restartFeed());
window.addEventListener('pagehide',stopFeed);
window.addEventListener('pageshow',restartFeed);

// Full-screen, native modal with touch gestures, zoom and keyboard control.
const viewer=$('viewer'), stage=$('viewerStage'), image=$('viewerImage');
const plus=$('zoomIn'), minus=$('zoomOut'), prev=$('viewerPrev'), next=$('viewerNext');
let activeIndex=0, trigger=null, zoom=1, x=0, y=0, lastTap=null, openingScroll=0, oldBodyStyles=null;
let gesture=null;
const pointers=new Map();
const MAX_ZOOM=6;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

function imageBounds() {
  const rect=stage.getBoundingClientRect();
  const naturalW=image.naturalWidth || rect.width;
  const naturalH=image.naturalHeight || rect.height;
  const factor=Math.min(rect.width/naturalW,rect.height/naturalH);
  return {rect,width:naturalW*factor,height:naturalH*factor};
}
function applyTransform() {
  const {rect,width,height}=imageBounds();
  const maxX=Math.max(0,(width*zoom-rect.width)/2);
  const maxY=Math.max(0,(height*zoom-rect.height)/2);
  x=clamp(x,-maxX,maxX); y=clamp(y,-maxY,maxY);
  image.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+zoom+')';
  minus.disabled=zoom<=1.001;
  plus.disabled=zoom>=MAX_ZOOM-.001;
  stage.style.cursor=zoom>1?'grab':'zoom-in';
}
function resetZoom() {zoom=1;x=0;y=0;lastTap=null;applyTransform();}
function setZoom(nextZoom, clientX, clientY) {
  nextZoom=clamp(nextZoom,1,MAX_ZOOM);
  const {rect}=imageBounds();
  const ax=clientX==null?0:clientX-rect.left-rect.width/2;
  const ay=clientY==null?0:clientY-rect.top-rect.height/2;
  const ratio=nextZoom/zoom;
  x=ax-(ax-x)*ratio; y=ay-(ay-y)*ratio;
  zoom=nextZoom;
  applyTransform();
}
function updateViewer() {
  const photo=photos[activeIndex];
  if (!photo) return;
  resetZoom();
  image.src=photo.src; image.alt=photo.title+' — фото '+(photo.index+1);
  $('viewerCount').textContent=(activeIndex+1)+' / '+photos.length;
  $('viewerTitle').textContent=photo.title;
  prev.hidden=next.hidden=photos.length<2;
  carousels[photo.projectIndex].scrollTo(photo.index,true);
  // Preload only the next original.
  if (photos.length > 1) new Image().src = photos[(activeIndex+1)%photos.length].src;
}
function move(step) {
  if(!viewer.open || photos.length<2) return;
  pointers.clear();gesture=null;
  activeIndex=(activeIndex+step+photos.length)%photos.length;
  updateViewer();
}
function openViewer(index, button) {
  if(viewer.open) return;
  stopFeed();
  activeIndex=index; trigger=button; openingScroll=window.scrollY;
  oldBodyStyles={position:document.body.style.position,top:document.body.style.top,width:document.body.style.width};
  document.body.style.position='fixed';
  document.body.style.top='-'+openingScroll+'px';
  document.body.style.width='100%';
  document.body.classList.add('viewer-open');
  viewer.showModal();
  updateViewer();
  $('viewerClose').focus({preventScroll:true});
}
function closeViewer() {if(viewer.open) viewer.close();}
viewer.addEventListener('close',()=>{
  pointers.clear();gesture=null;resetZoom();
  document.body.classList.remove('viewer-open');
  if(oldBodyStyles) Object.assign(document.body.style,oldBodyStyles);
  oldBodyStyles=null;
  const oldBehavior=document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior='auto';
  window.scrollTo(0,openingScroll);
  document.documentElement.style.scrollBehavior=oldBehavior;
  if(trigger) trigger.focus({preventScroll:true});
  trigger=null;
  restartFeed();
});
$('viewerClose').addEventListener('click',closeViewer);
plus.addEventListener('click',()=>setZoom(zoom*1.6));
minus.addEventListener('click',()=>setZoom(zoom/1.6));
prev.addEventListener('click',()=>move(-1));
next.addEventListener('click',()=>move(1));
image.addEventListener('load',applyTransform);
image.addEventListener('error',()=>{$('viewerTitle').textContent='Не удалось открыть: '+photos[activeIndex].title;});
if ('ResizeObserver' in window) new ResizeObserver(()=>{if(viewer.open)applyTransform();}).observe(stage);
document.addEventListener('keydown',e=>{
  if(!viewer.open) return;
  if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}
  if(e.key==='ArrowRight'){e.preventDefault();move(1);}
  if(e.key==='+' || e.key==='='){e.preventDefault();setZoom(zoom*1.6);}
  if(e.key==='-'){e.preventDefault();setZoom(zoom/1.6);}
  if(e.key==='0'){e.preventDefault();resetZoom();}
});
stage.addEventListener('wheel',e=>{
  if(e.target.closest('button')) return;
  e.preventDefault();
  setZoom(zoom*Math.exp(-e.deltaY*.0025),e.clientX,e.clientY);
},{passive:false});

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
function startPinch() {
  const [a,b]=[...pointers.values()];
  const center=midpoint(a,b);
  gesture={type:'pinch',distance:Math.max(1,distance(a,b)),center,zoom,x,y};
  lastTap=null;
}
stage.addEventListener('pointerdown',e=>{
  if(e.target.closest('button') || (e.pointerType==='mouse' && e.button!==0)) return;
  e.preventDefault();
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  stage.setPointerCapture(e.pointerId);
  if(pointers.size>=2){startPinch();return;}
  gesture={type:'single',startX:e.clientX,startY:e.clientY,originX:x,originY:y,startZoom:zoom,moved:false,time:performance.now(),hadPinch:false};
});
stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)||!gesture)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>=2 && gesture.type==='pinch'){
    const [a,b]=[...pointers.values()];
    const center=midpoint(a,b);
    const rect=stage.getBoundingClientRect();
    const cx=rect.left+rect.width/2, cy=rect.top+rect.height/2;
    zoom=clamp(gesture.zoom*distance(a,b)/gesture.distance,1,MAX_ZOOM);
    const ratio=zoom/gesture.zoom;
    x=center.x-cx-(gesture.center.x-cx-gesture.x)*ratio;
    y=center.y-cy-(gesture.center.y-cy-gesture.y)*ratio;
    applyTransform();
  } else if(gesture.type==='single') {
    const dx=e.clientX-gesture.startX,dy=e.clientY-gesture.startY;
    if(Math.hypot(dx,dy)>8)gesture.moved=true;
    if(gesture.startZoom>1){x=gesture.originX+dx;y=gesture.originY+dy;applyTransform();}
  }
});
function finishPointer(e,cancelled=false) {
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(!gesture)return;
  if(pointers.size>=2){startPinch();return;}
  if(pointers.size===1){
    const p=[...pointers.values()][0];
    gesture={type:'single',startX:p.x,startY:p.y,originX:x,originY:y,startZoom:zoom,moved:true,time:performance.now(),hadPinch:true};
    return;
  }
  const g=gesture;gesture=null;
  if(cancelled || g.type!=='single' || g.hadPinch)return;
  const dx=e.clientX-g.startX,dy=e.clientY-g.startY;
  if(g.startZoom<=1.001 && Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.25){
    lastTap=null;move(dx<0?1:-1);return;
  }
  if(!g.moved && Math.hypot(dx,dy)<12 && performance.now()-g.time<350){
    const now=performance.now();
    if(lastTap && now-lastTap.time<320 && Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<40){
      setZoom(zoom>1.001?1:2.5,e.clientX,e.clientY);lastTap=null;
    }else{
      lastTap={time:now,x:e.clientX,y:e.clientY};
    }
  }else lastTap=null;
}
stage.addEventListener('pointerup',e=>finishPointer(e));
stage.addEventListener('pointercancel',e=>finishPointer(e,true));
stage.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))finishPointer(e,true);});
if(matchMedia('(pointer:fine)').matches) $('viewerHint').textContent='Стрелки для перелистывания · Колесо или двойной щелчок для увеличения';
