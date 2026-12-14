(() => {
'use strict';
const scents = window.SCENTS, $ = (s,scope=document) => scope.querySelector(s);
const $$ = (s,scope=document) => Array.from(scope.querySelectorAll(s));
const main=$('#main'), mast=$('#mast'), foot=$('#colophon'), sheet=$('#sheet');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const media = name => window.ATLAS_MEDIA?.[name] || 'assets/'+name+'.webp';
const read = (key,def) => {try{return JSON.parse(localStorage.getItem('atlas.'+key))??def}catch{return def}};
const write = (key,val) => {try{localStorage.setItem('atlas.'+key,JSON.stringify(val));return true}catch{return false}};
const canon = id => scents.find(s=>s.id===id);
const getIds = key => {const list=read(key,[]);return Array.isArray(list)?[...new Set(list.filter(canon))]:[]};
let en=read('lang','zh')==='en',saved={heart:getIds('heart'),try:getIds('try')};
let lastScene=0, quiz=[], page, scent, index, effects=[], cleanups=[], toastId, cardURL, version=0, frame, routeKey='';
const t=(zh,eng)=>en?eng:zh, pair=a=>a[+en], name=s=>t(s.cn,s.en), num=n=>'0'+(n+1);
const noteNames=s=>s.chapters.map(name);
const levels=()=>[t('前调','Top'),t('中调','Heart'),t('后调','Base')];
const noteRoles=['Top note','Heart note','Base note'];
const gallery=s=>'#/scent/'+s.id;
const journey=s=>'#/journey/'+s.id;
const display=(s,cls='')=>`<span class="display-name ${cls}">${name(s)} <i>${s.time}</i></span>`;
const assets = (s,loading='lazy')=>`<img class="packshot" src="${media(s.id+'Hero')}" alt="${name(s)} ${s.time}" loading="${loading}" draggable="false">`;
const texture = (s,n)=>`<span class="texture" style="background-image:url('${media('botany')}');background-position:${n*50}% ${scents.indexOf(s)*50}%" aria-hidden="true"></span>`;
const motion = () => reduce.matches?'instant':'smooth';
const paths={
  plus:'M4 12h16M12 4v16',close:'M4 4l16 16M4 20 20 4',tick:'m4 12 5 5L20 6',
  heart:'M12 20.8 3.8 13A5.9 5.9 0 0 1 12 4.6 5.9 5.9 0 0 1 20.2 13Z',
  menu:'M2 8h20M2 16h20',card:'M2 4h20v16H2zM13 7v10m3-8h3m-3 3h3M4.5 15l3-4 3 4',
  zoom:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14m5 12 6.5 6.5M6.5 10h7M10 6.5v7',
  shrink:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14m5 12 6.5 6.5M6.5 10h7',
  spray:'M2 11h10v10H2zM4 11V7h6v4M7 7V4h4M14 4h.5M18 2h.5M18 6h.5M22 1h.5M22 5h.5M22 9h.5',
  list:'M3 6h2m4 0h12M3 12h2m4 0h12M3 18h2m4 0h12',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',collapse:'M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6',
  sound:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',mute:'M3 11v2m4-5v8m5-6v4m5-6v8m4-5v2',
  drop:'M12 2C9 7 4.5 11 4.5 15a7.5 7 0 0 0 15 0c0-4-4.5-8-7.5-13ZM8 15c.1 2 1.5 3 3 3'
};
const icon=(id,size=20)=>`<svg class="ic ic-${id}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[id]}"/></svg>`;
const btn=(attr,ico,label,cls='round')=>`<button type="button" ${attr} class="${cls}" aria-label="${label}" title="${label}">${icon(ico)}</button>`;
const link=(url,txt,cls='line-link')=>`<a href="${url}" class="${cls}">${txt}</a>`;
const logo=()=>`<a class="logo" href="#/" aria-label="SCENT ATLAS ${t('首页','Home')}">SCENT ATLAS<span>气 味 地 形</span></a>`;
function navigation(){
  return [['home',t('气味旅程','Journey'),'#/'],['archive',t('香气档案','Collection'),'#/archive'],['finder',t('寻香指南','Scent finder'),'#/finder'],['about',t('品牌故事','Our story'),'#/about']]
    .map(([k,n,h])=>`<a href="${h}" ${k===page||page==='scent'&&k==='archive'?'aria-current="page"':''}>${n}</a>`).join('');
}
function header(){
  mast.innerHTML=`${logo()}<nav aria-label="${t('主导航','Main')}">${navigation()}</nav><div class="utilities">
  <button data-lang class="lang" aria-label="${t('English','简体中文')}">${t('EN','中')}</button><span class="rule"></span>
  <button data-open="heart" class="lib" title="${t('我的收藏','Favourites')}" aria-label="${t('我的收藏','Favourites')}">${icon('heart',21)}<sup></sup></button>
  ${btn('data-open="menu"','menu',t('菜单','Menu'),'hamb')}</div>`;
  $('a.skip').textContent=t('跳过导航','Skip to content');
  foot.innerHTML=`<div>${logo()}<nav>${navigation()}</nav><button data-top>${t('回到顶部','Back to top')}</button></div>
  <div><span>© SCENT ATLAS</span><span>${t('实验香氛概念作品 · 暂未发售','A conceptual fragrance project · Not for sale')}</span><button data-open="heart">${t('我的收藏','Favourites')} ${icon('heart',16)}</button></div>`;
}
function dispose(){
  cancelAnimationFrame(frame);
  effects.splice(0).forEach(x=>x?.destroy());
  cleanups.splice(0).forEach(f=>f());
}
function on(el,evt,fn,opts){el.addEventListener(evt,fn,opts);cleanups.push(()=>el.removeEventListener(evt,fn,opts))}
function weather(el,s){
  if(!el||!window.createWeather)return;
  const w=window.createWeather(el,{id:s.id,reduced:reduce.matches});effects.push(w);return w;
}
function toast(txt){clearTimeout(toastId);const box=$('#toast');box.textContent=txt;box.classList.add('visible');toastId=setTimeout(()=>box.classList.remove('visible'),2450)}
function heart(s){
  return btn(`data-save="heart" data-id="${s.id}"`,'heart',t('收藏','Save'),'save-pin');
}
function essayHead(eyebrow,title){
  return `<div class="section-title"><div class="eyebrow">${eyebrow}</div><h2>${title}</h2></div>`;
}
function clock(active,kind='select'){
  return `<div class="clock" role="group" aria-label="${t('选择时刻','Select a moment')}">${scents.map((s,i)=>
    `<button data-${kind}="${i}" aria-pressed="${active===i}" aria-label="${name(s)} ${s.time}"><i></i>${s.time}</button>`).join('')}</div>`;
}
function archive(cards,full=false){
  return `<section class="archive ${full?'standalone':''}" id="collection">
    <div class="archive-cap"><div> <span class="eyebrow">The scent archive</span><${full?'h1':'h2'}>${t('香气档案','The collection')}</${full?'h1':'h2'}></div>
    ${full?`<div class="switch">${btn('data-view="grid" aria-pressed="true"','expand',t('影像','Images'),'toggle')}${btn('data-view="list" aria-pressed="false"','list',t('按香调对照','Compare notes'),'toggle')}</div>`:link('#/archive',t('查看全部','View collection'))}</div>
    <div class="archive-grid">${cards.map(s=>`<article class="tile" data-record="${s.id}">
      <a href="${gallery(s)}" aria-label="${t('查看','View')} ${name(s)} ${s.time}"><div class="tile-photo">${assets(s,full?'eager':'lazy')}<span class="number">Nº ${num(scents.indexOf(s))}</span><span class="tile-see">${t('探索香气','Explore')}</span></div>
      <div class="tile-heading">${display(s)}</div>
      <p>${pair(s.family)}<b></b>${noteNames(s).join(' / ')}</p><div class="tile-compare">${s.chapters.map((n,i)=>`<span><small>${levels()[i]}</small>${name(n)}</span>`).join('')}</div>
      </a>${heart(s)}</article>`).join('')}</div></section>`;
}
function invite(){
  return `<section class="invite"><img src="${media('moss')}" alt="" loading="lazy">
    <div><div class="eyebrow">Scent finder</div><h2>${t('此刻，你想去哪里？','Where would you go?')}</h2>${link('#/finder',t('寻找我的香气','Find my scent'))}</div></section>`;
}
function intro(s){
  return `<div class="cover-text"><div class="tag"><span>EAU DE PAYSAGE</span><b></b>${t('风景香水','№ '+num(scents.indexOf(s)))}</div>
  <h1 lang="en"><span>${s.title[0]}</span><em>${s.title[1]}</em></h1>
  <p>${pair(s.poem)}</p>
  ${link(gallery(s),t('探索'+s.cn+' '+s.time,'Explore '+s.time),'cover-link')}</div>`;
}
function storyText(s){
  return s.chapters.map((n,i)=>`<div class="chapter${i===0?' now':''}" data-ch="${i}">
  <div class="tag">0${i+1}<b></b>${noteRoles[i].toUpperCase()}</div>
  <h2>${pair(n.title)}</h2>${!en?`<i>${n.title[1]}</i>`:''}
  <p>${pair(n.body)}</p>
  <button data-detail="${i}">${name(n)}　·　${pair(n.sub)} ${icon('plus',17)}</button></div>`).join('');
}
function home(){
  const s=scent;
  main.innerHTML=`<section class="cover" id="top" aria-label="${t('风景香水','Eau de paysage')}">
    <div class="cover-plates">${scents.map((x,i)=>`<div class="plate ${x.id} ${i===index?'shown':''}" aria-hidden="${i!==index}">${assets(x,'eager')}</div>`).join('')}</div>
    <canvas class="air" aria-hidden="true"></canvas>
    <div class="cover-shade"></div>
    <div class="loupe" aria-hidden="true"><img alt="" class="packshot" src="${media(s.id+'Hero')}"></div>
    <div class="cover-live" aria-live="polite">${intro(s)}</div>
    <a class="glass-target" href="${gallery(s)}" aria-label="${t('互动查看瓶身','View bottle in 3D')}"><span>${icon('plus',17)}</span></a>
    <div class="cover-base">
      <button class="scroll-cta" data-story><span></span>${t('向下探索','Scroll to explore')}</button>
      ${clock(index)}
      <div class="controls">
        <button type="button" data-step="-1" aria-label="${t('上一支','Previous fragrance')}">${t('上一支','Prev')}</button>
        <button type="button" data-step="1" aria-label="${t('下一支','Next fragrance')}">${t('下一支','Next')}</button>
      </div>
    </div>
  </section>
  <section class="overture">
    <div class="inscription"><div class="eyebrow">The landscape within</div>
    <h2>${t('气味没有形状。<br>记忆，却有地形。','Scent has no shape.<br>Memory has a landscape.')}</h2>
    <p>${t('有些地方，闭上眼睛才能抵达。','Some places can only be reached with closed eyes.')}</p>
    <div class="hairline"></div></div>
    <img class="drop" decoding="async" fetchpriority="low" src="${media('droplet')}" alt="">
  </section>
  <section class="journey" id="story" aria-label="${t('气味章节','The fragrance journey')}">
    <div class="travel">
      <div class="canopy">${s.scene.map((v,i)=>`<img src="${media(v)}" class="${i===0?'now':''}" alt="" loading="lazy">`).join('')}</div>
      <canvas class="air" aria-hidden="true"></canvas><div class="travel-shade"></div><div class="cleared"></div>
      <div class="travel-indicator"></div><div class="chapters">${storyText(s)}</div>
      <div class="chapter-steps">${levels().map((v,i)=>`<button data-jump="${i}" aria-pressed="${i===0}">0${i+1}　${v}</button>`).join('')}</div>
      <div class="travel-end"><button data-swirl aria-pressed="false">${icon('drop')}<span>${pair(s.gesture)}</span></button>
      <a href="${gallery(s)}" class="go-view">${t('查看香水','View fragrance')}</a></div>
    </div>
  </section><section class="discover">
   <div class="discover-inner"><div class="eyebrow">Eau de paysage</div><div class="discovery-label"></div></div>
  </section>${archive(scents)}${invite()}`;
  const cover=$('.cover'),travel=$('.travel'),story=$('.journey'), discovery=$('.discover'), lens=$('.loupe');
  const fog=weather($('.air',cover),s), deep=weather($('.air',travel),s);
  let ch=-1,rest,entered=false, startX,startY,dragged=false, viewer;
  function sync(){
    const v=scent;
    $('.discovery-label').innerHTML=`<h2>${display(v)}</h2><p>${noteNames(v).join('　/　')}</p>${link(gallery(v),t('近看这支香气','Open fragrance'))}`;
    $('.travel-indicator').innerHTML=`<span>${name(v)}</span>　${v.time}`;
    $('.go-view').href=gallery(v);$('.glass-target').href=gallery(v);
    $('.cover').dataset.id=v.id;$('.travel').dataset.id=v.id;
    $('.discover').style.setProperty('--tone',v.tone);
    if(viewer) viewer.switch(v);
  }
  function choose(id){
    id=(id+3)%3;
    if(index===id)return;
    index=id;scent=scents[id];lastScene=id;
    remember({hash:'#/home/'+scent.id},true);
    $$('.cover .plate').forEach((el,i)=>{el.classList.toggle('shown',i===id);el.setAttribute('aria-hidden',i!==id)});
    $$('.clock button').forEach((el,i)=>el.setAttribute('aria-pressed',i===id));
    $('.cover-live').innerHTML=intro(scent);
    $('img',lens).src=media(scent.id+'Hero');lens.classList.remove('active');
    $$('.canopy img').forEach((img,i)=>{img.src=media(scent.scene[i])});
    $('.chapters').innerHTML=storyText(scent);
    $('button[data-swirl] span').textContent=pair(scent.gesture);
    fog?.setScent(scent.id);deep?.setScent(scent.id);fog?.burst(.73,.5);
    ch=-1;sync();scrollEffect();
  }
  function toChapter(i){
    const y=story.offsetTop+(story.offsetHeight-travel.offsetHeight)*[.06,.5,.94][i];
    window.scrollTo({top:y,behavior:motion()});
  }
  on(cover,'click',e=>{
    if(dragged && e.target.closest('a')){e.preventDefault();return}
    const a=e.target.closest('button');
    if(!a)return;
    if(a.hasAttribute('data-step'))choose(index+Number(a.dataset.step));
    if(a.hasAttribute('data-select'))choose(Number(a.dataset.select));
    if(a.hasAttribute('data-story'))toChapter(0);
  });
  on(cover,'touchstart',e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY;dragged=false},{passive:true});
  on(cover,'touchend',e=>{
    if(e.touches.length||e.changedTouches.length!==1)return;
    const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.6){
      if(e.cancelable)e.preventDefault();
      dragged=true;choose(index+(dx>0?-1:1));setTimeout(()=>dragged=false,300);
    }else if(e.cancelable && Math.hypot(dx,dy)<12){
      // A tap landing while a native fling ends may never dispatch a compatibility click.
      const control=e.target.closest('[data-select],[data-step]');
      if(control){e.preventDefault();control.click()}
    }
  },{passive:false});
  on(window,'keydown',e=>{
    if(sheet.open||scrollY>=cover.offsetHeight*.75||e.altKey||e.ctrlKey||e.metaKey)return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();choose(index+(e.key==='ArrowRight'?1:-1))}
  });
  on(cover,'pointermove',e=>{
    if(reduce.matches||e.pointerType==='touch')return;
    cover.style.setProperty('--px',e.clientX+'px');cover.style.setProperty('--py',(e.clientY+scrollY)+'px');
    lens.classList.toggle('active',scrollY<5 && !!e.target.closest('.glass-target'));
  },{passive:true});
  on(cover,'pointerleave',()=>lens.classList.remove('active'));
  function clearMist(e){
    const r=travel.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    travel.style.setProperty('--x',(x*100)+'%');travel.style.setProperty('--y',(y*100)+'%');
  }
  on(travel,'pointermove',clearMist,{passive:true});
  on(travel,'pointerdown',clearMist,{passive:true});
  on(travel,'click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-jump'))toChapter(+b.dataset.jump);
    if(b.hasAttribute('data-swirl')){
      const val=travel.classList.toggle('exploring');b.setAttribute('aria-pressed',val);deep?.burst(.65,.52);
      travel.style.setProperty('--x','65%');travel.style.setProperty('--y','48%');
    }
    if(b.hasAttribute('data-detail'))showNote(scent,+b.dataset.detail);
  });
  const introSection=$('.overture'), drop=$('.drop',introSection), plates=$('.cover-plates');
  let lastY, waitingForDrop=false;
  function releaseDrop(){
    if(!drop.naturalWidth)return;
    waitingForDrop=false;
    drop.classList.add('revealed');
    if(!reduce.matches)drop.classList.add('falling');
  }
  on(drop,'load',()=>{if(waitingForDrop)releaseDrop()});
  on(drop,'animationend',()=>drop.classList.remove('falling'));
  function updateDrop(scrolled){
    const r=introSection.getBoundingClientRect(), y=scrollY;
    // Wait for enough of the composition to be visible, even in a short landscape viewport.
    const inFrame=innerHeight-r.top>=Math.min(r.height*.67,innerHeight*.74);
    if(y<=0||r.top>=innerHeight-1){
      waitingForDrop=false;
      drop.classList.remove('revealed','falling');
    }else if(inFrame&&!drop.classList.contains('revealed')){
      if(lastY===undefined||r.bottom<=0){
        // A restored page position or a direct chapter link isn't a new downward pass.
        waitingForDrop=false;
        drop.classList.add('revealed');
      }else if(scrolled&&y>lastY){
        waitingForDrop=true;
        releaseDrop();
      }
    }else if(!inFrame){
      waitingForDrop=false;
    }
    // A mobile toolbar resize can arrive before the pending scroll frame.
    if(scrolled||lastY===undefined||y<=0)lastY=y;
  }
  function scrollEffect(scrolled=false){
    updateDrop(scrolled);
    const rect=story.getBoundingClientRect(), progress=Math.max(0,Math.min(1,-rect.top/Math.max(1,story.offsetHeight-travel.offsetHeight)));
    const now=progress<.32?0:progress<.67?1:2;
    if(ch!==now){
      ch=now;
      $$('.canopy img').forEach((el,i)=>el.classList.toggle('now',i===now));
      $$('.chapter').forEach((el,i)=>{el.classList.toggle('now',i===now);el.inert=i!==now});
      $$('[data-jump]').forEach((el,i)=>el.setAttribute('aria-pressed',i===now));
      if(rect.top<100&&rect.bottom>0)deep?.burst(.6,.48);
    }
    if(!reduce.matches){
      if(scrollY>5)lens.classList.remove('active');
      if(scrollY<cover.offsetHeight*1.1)plates.style.transform=`translateY(${scrollY*.21}px) scale(${1+scrollY*.00012})`;
      travel.style.setProperty('--scale',1+progress*.085);
    }
  }
  sync();
  // render() restores the scroll position just after mounting the home page.
  queueMicrotask(()=>{if(cover.isConnected)scrollEffect()});
  const io=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting&&!entered){
      entered=true;discovery.insertAdjacentHTML('afterbegin',stage(scent,true));
      viewer=mountStage($('.object-stage',discovery),scent,true);
      io.disconnect();
    }
  },{rootMargin:'320px'});
  io.observe(discovery);
  on(window,'scroll',()=>{cancelAnimationFrame(rest);rest=requestAnimationFrame(()=>scrollEffect(true))},{passive:true});
  on(window,'resize',()=>scrollEffect());
  cleanups.push(()=>{cancelAnimationFrame(rest);io.disconnect()});
}



function stage(s,small=false){
  return `<div class="object-stage ${small?'inline':''}" data-art="${s.id}">
    <img src="${media(s.object)}" class="land" alt="">
    <div class="vapor" aria-hidden="true"></div><output class="trace" aria-live="polite"></output>
    <canvas class="air" aria-hidden="true"></canvas><div class="floor"></div>
    <div class="flacon-wrap"><canvas class="flacon" tabindex="0" role="button" aria-label="${t('试喷香水，方向键旋转瓶身','Spray perfume. Use arrow keys to rotate.')}"></canvas></div>
    <div class="obj-tools">
    <button type="button" data-spin class="round" title="${t('旋转瓶身','Turn bottle')}">${t('转动','Turn')}</button>
    ${btn('data-zoom aria-pressed="false"','zoom',t('放大细节','Zoom in'))}
    ${btn('data-reset','collapse',t('还原视角','Reset view'))}</div>
    <div class="object-floor"><span>${t('拖动旋转','Drag to turn')}　360°</span><button data-spray>${icon('spray',18)} ${t('轻按试喷','Spray')}</button></div>
    </div>`;
}
function mountStage(root,s,inline=false){
  const canvas=$('.flacon',root), image=$('.land',root);
  const mist=weather($('.air',root),s);
  const flacon=window.createFlacon(canvas,{...s,image,reduced:reduce.matches,inline});
  effects.push(flacon);
  let zoomed=false,timer,sprayStep=0,active=s;
  function fadeTrace(){
    clearTimeout(timer);
    root.classList.remove('spritz');
    $('.trace',root).textContent='';
    $('.vapor',root).replaceChildren();
  }
  function scale(on){
    const b=$('[data-zoom]',root);
    zoomed=on;
    b.setAttribute('aria-pressed',on);
    b.title=on?t('缩小','Zoom out'):t('放大细节','Zoom in');b.setAttribute('aria-label',b.title);
    b.innerHTML=icon(on?'shrink':'zoom');
    root.classList.toggle('zoomed',on);flacon.zoom(on);
  }
  function plume(){
    if(zoomed)scale(false);
    fadeTrace();
    const step=sprayStep%3, n=active.chapters[step];
    $('.vapor',root).innerHTML=texture(active,step);
    $('.trace',root).innerHTML=`<small>${levels()[step]}　/　0${step+1}</small><span>${name(n)}</span>`;
    flacon.setNote(step);
    sprayStep++;
    void root.offsetHeight;
    root.classList.add('spritz');
    timer=setTimeout(fadeTrace,3600);
    mist?.burst(.58,.29);
  }
  let xy;
  on(canvas,'pointerdown',e=>{xy=[e.clientX,e.clientY]});
  on(canvas,'pointerup',e=>{if(xy&&Math.hypot(e.clientX-xy[0],e.clientY-xy[1])<5)plume();xy=null});
  on(canvas,'keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();flacon.turn((e.key==='ArrowRight'?1:-1)*Math.PI/4)}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat){plume();flacon.spray()}}
    if(e.key==='Home'||e.key==='Escape'){e.preventDefault();scale(false);flacon.reset()}
  });
  on(root,'click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-zoom'))scale(!zoomed);
    if(b.hasAttribute('data-spray')){plume();flacon.spray()}
    if(b.hasAttribute('data-spin'))flacon.turn(Math.PI*.5);
    if(b.hasAttribute('data-reset')){fadeTrace();sprayStep=0;scale(false);flacon.reset()}
  });
  cleanups.push(()=>clearTimeout(timer));
  return {
    focus(i){flacon.setNote(i);mist?.burst(.5,.3+.2*i)},
    switch(next){
      active=next;sprayStep=0;fadeTrace();
      if(!reduce.matches){
        const previous=image.cloneNode();previous.classList.add('departing');
        image.after(previous);
        previous.animate([{opacity:.92},{opacity:0}],{duration:850,easing:'ease-out'}).onfinish=()=>previous.remove();
      }
      root.dataset.art=next.id;image.src=media(next.object);mist?.setScent(next.id);
      scale(false);flacon.setScent({...next,image});flacon.reset();
    }
  };
}
function productInfo(s){
  const i=scents.indexOf(s);
  return `<div class="dossier-body">
    <div class="folio"><span class="eyebrow">Eau de paysage &nbsp; / &nbsp; Nº ${num(i)}</span>${heart(s)}</div>
    <h1>${display(s)}</h1><div class="roman">${t(s.en,s.cn+' · 气味地形')}</div>
    <p class="desc">${pair(s.description)}</p>
    <div class="formula"><span>${pair(s.family)}</span><b></b>${pair(s.feel)}</div>
    <div class="note-index">${s.chapters.map((n,k)=>`<button data-detail="${k}">
      <small>${levels()[k]}</small> <span>${name(n)}${icon('plus',14)}</span></button>`).join('')}</div>
    <div class="actions"><button class="ink-btn" data-save="try" data-id="${s.id}"></button>
    <button class="paper-btn" data-print="${s.id}">${icon('card',19)}${t('风景卡','Postcard')}</button></div>
    <p class="unreleased">${t('概念香水 · 尚未发售，清单仅保存于此设备。','Concept fragrance · Not for sale. Lists are stored on this device.')}</p>
    <div class="dossier-links">${link(journey(s),t('走进这片风景','Enter the landscape'))}
    <button class="text-btn" data-open="try">${t('试香清单','Sample list')} <span data-count></span></button></div>
  </div>`;
}
function botanics(s){
  return `<section class="materials">
  ${essayHead('Olfactory notes',t('香材特写','The ingredients'))}
  <div class="herb-row">${s.chapters.map((n,i)=>`<button data-detail="${i}" class="herb">${texture(s,i)}
  <span class="eyebrow">0${i+1}　/　${noteRoles[i]}</span>
  <span>${name(n)} ${!en?`<i>${n.en}</i>`:''}</span>
  <span class="round">${icon('plus',19)}</span></button>`).join('')}</div></section>`;
}
function nextScent(s){
  const next=scents[(scents.indexOf(s)+1)%3];
  return `<a class="next-scent" href="${gallery(next)}"><img alt="" loading="lazy" src="${media(next.scene[0])}"><div><span class="eyebrow">${t('下一站','Next landscape')}</span>${display(next)}</div></a>`;
}
function dossier(){
  main.innerHTML=`<div class="dossier">
    <div class="showcase">${stage(scent)}<a class="back" href="#/archive">${t('全部香气','Collection')}</a>
    <div class="stage-selector">${clock(index,'goto')}</div></div>
    <section class="dossier-copy">${productInfo(scent)}</section>
  </div><div class="dossier-related">${botanics(scent)}${nextScent(scent)}</div>`;
  const viewer=mountStage($('.object-stage'),scent);
  on(main,'click',e=>{
    const b=e.target.closest('[data-detail],[data-goto]');
    if(!b)return;
    if(b.hasAttribute('data-detail')){viewer.focus(+b.dataset.detail);showNote(scent,+b.dataset.detail)}
    else {
      const i=+b.dataset.goto;if(i===index)return;
      scent=scents[i];index=i;lastScene=i;
      remember({hash:gallery(scent)},true);document.title=name(scent)+' '+scent.time+' · SCENT ATLAS';
      $('.dossier-copy').innerHTML=productInfo(scent);
      $('.dossier-related').innerHTML=botanics(scent)+nextScent(scent);
      $$('[data-goto]').forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
      viewer.switch(scent);syncSaved();
    }
  });
  on(main,'pointerover',e=>{
    const b=e.target.closest('.note-index [data-detail]');
    if(b&&!b.contains(e.relatedTarget))viewer.focus(+b.dataset.detail);
  });
}
function showNote(s,i){
  const n=s.chapters[i];
  openSheet('detail',`<div class="note-art">${texture(s,i)}</div><div class="note-panel">
  <div class="tag">${s.time}<b></b>${levels()[i]} ${en?'':noteRoles[i].toUpperCase()}</div>
  <h2 id="sheet-name">${name(n)}<i>${t(n.en,n.cn)}</i></h2>
  <p>${pair(n.fact)}</p>
  <div class="note-switch">${s.chapters.map((v,j)=>`<button data-botanic="${j}" aria-pressed="${i===j}">${name(v)}</button>`).join('')}</div></div>`);
  $('.note-switch').onclick=e=>{const dest=e.target.closest('button');if(dest){showNote(s,+dest.dataset.botanic);$('[aria-pressed=true]',sheet).focus({preventScroll:true})}};
}
function about(){
  main.innerHTML=`<section class="editorial">
    <img src="${media('forest')}" alt=""><canvas class="air" aria-hidden="true"></canvas>
    <div><div class="eyebrow">SCENT ATLAS &nbsp; / &nbsp; Our story</div>
    <h1>${t('气味是另一种抵达。','Another way to arrive.')}</h1>
    <i>${t('An atlas of places, kept in scent.','气味地形')}</i></div>
  </section>
  <section class="essay">
    <div><div class="eyebrow">01　/　Memory</div><h2>${t('记住一处地方','To remember a place')}</h2>
    <p>${t('回到一片森林，有时只需要闻到雨打在树皮上的味道。我们从这些小小的瞬间出发，用气味画一张地图。','Sometimes the smell of wet bark is all it takes to return to a forest. Our atlas begins with moments like these.')}</p>
    <p>${t('地图上有三个时刻。04:17，林间的雨刚刚停。06:32，海风带走最后一点睡意。19:08，沙丘还留着太阳的温度。','Three times mark the map. At 04:17 the rain stops. At 06:32 a breeze blows in from the sea. At 19:08 the dunes still hold the sun.')}</p></div>
    <figure><img src="${media('cedar')}" alt="${t('晨光穿过雪松','First light through cedar')}" loading="lazy"></figure>
  </section>
  <section class="essay second">
    <figure><img src="${media('studio')}" alt="${t('窗边的香材与手记','A notebook and aromatic extracts')}" loading="lazy"></figure>
    <div><div class="eyebrow">02　/　Composition</div><h2>${t('把风景写进香调','Composing a landscape')}</h2>
    <p>${t('怎样留下雨后湿冷的空气？在「雨后」的构想里，佛手柑像穿过薄雾的第一束光。苔藓把视线引到脚边，最后留在衣角的，是一小片干燥的雪松。','What would keep the coolness of rain? We imagined bergamot as the first light through mist, moss drawing the eye down to the forest floor, and cedar holding warmth in the cuff of a sleeve.')}</p>
    <p>${t('气味地形是一项实验香氛企划。三支风景香水都处于概念阶段，你可以将喜欢的时刻收藏，或带走一张风景卡。','Scent Atlas is a conceptual fragrance project. Save a favourite, or take a postcard of a landscape with you.')}</p>
    ${link('#/archive',t('翻阅香气档案','Browse the archive'))}</div>
  </section>${invite()}`;
  weather($('.air'),scents[0]);
}
function quizContent(){
  const q=quiz.length;
  const questions=[
    t('此刻，你想去哪里？','Where would you go?'),
    t('想把哪种气息带在身上？','Which note stays with you?'),
    t('你想留住怎样的心境？','Which feeling would you keep?')
  ];
  const answers=[
    [t('雨后的雾林','A forest after rain'),t('清晨的海岸','The shore at dawn'),t('暮色的沙丘','The dunes at dusk')],
    [t('微凉的青苔','Cool moss'),t('微辛的胡椒','Bright pepper'),t('清新的鼠尾草','Fresh sage')],
    [t('晒过太阳的暖意','Quiet warmth'),t('林间独处的宁静','Solitude'),t('迎风而行的自在','A sense of freedom')]
  ];
  const order=[[0,1,2],[0,2,1],[2,0,1]];
  const images=[['forest','coast','sand'],['moss','sand','sage'],['santal','cedar','wood']];
  if(q===3){
    const winner=quiz.find(v=>quiz.filter(x=>x===v).length>1)??quiz[1];
    const s=scents[winner];
    const why=quiz.map((id,i)=>id===winner?answers[i][order[i].indexOf(id)]:null).filter(Boolean).join(t('，还有',' and '));
    return `<section class="result">
      <div class="result-art">${assets(s,'eager')}<canvas class="air" aria-hidden="true"></canvas></div>
      <div class="result-body"><div class="eyebrow">Your scent　/　Nº ${num(winner)}</div>
      <h1>${display(s)}</h1><i>${t(s.en,s.cn+' · 气味地形')}</i>
      <p>${t('你选了','You chose ')}${why}${t('。','. ')}${pair(s.description)}</p>
      <div class="formula">${noteNames(s).join('　/　')}</div>
      <div class="actions">${link(gallery(s),t('探索这支香气','Explore the fragrance'),'ink-btn')}${heart(s)}</div>
      <div class="dossier-links"><button data-repeat>${t('重新选香','Start again')}</button><button data-print="${s.id}">${icon('card',17)} ${t('保存风景卡','Save a postcard')}</button></div></div></section>`;
  }
  return `<section class="quiz">
    <div class="quiz-head">
    <div class="eyebrow">Scent finder　/　0${q+1} — 03</div>
    <h1>${questions[q]}</h1></div>
    <div class="choices">${answers[q].map((txt,i)=>`<button data-answer="${order[q][i]}" class="choice" style="--i:${i}">${q===1?texture(scents[order[q][i]],i===1?0:1):`<img src="${media(images[q][i])}" draggable="false" alt="">`}<span class="choice-name">${txt}</span></button>`).join('')}</div>
    <div class="steps">
      ${q?`<button data-rewind>${t('上一步','Back')}</button>`:'<span></span>'}
      <div>${[0,1,2].map(i=>`<i class="${q>=i?'done':''}"></i>`).join('')}</div>
      ${q?`<button data-repeat>${t('重选','Start again')}</button>`:`<a href="#/archive">${t('看全部','All scents')}</a>`}
    </div></section>`;
}
function finder(){
  let fx;
  function show(){
    fx?.destroy();
    main.innerHTML=quizContent();syncSaved();
    if(quiz.length===3){
      fx=weather($('.air'),canon($('[data-print]',main).dataset.print));
      fx?.burst(.5,.53);
    }
    foot.hidden=quiz.length!==3;
  }
  show();
  cleanups.push(()=>fx?.destroy());
  on(main,'click',e=>{
    const b=e.target.closest('[data-answer],[data-repeat],[data-rewind]');if(!b)return;
    if(b.hasAttribute('data-repeat'))quiz=[];
    else if(b.hasAttribute('data-rewind'))quiz.pop();
    else quiz.push(+b.dataset.answer);
    remember({quiz:quiz.slice()},true);
    show();window.scrollTo(0,0);focusHeading();
  });
}



function openSheet(type,html){
  if(cardURL){URL.revokeObjectURL(cardURL);cardURL=null}
  version++;
  sheet.className=type;sheet.innerHTML=`<div class="paper">${btn('data-close','close',t('关闭','Close'),'close')}${html}</div>`;
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
  $('[data-close]',sheet).focus({preventScroll:true});
}
function closeSheet(){
  if(sheet.open)sheet.close();
  if(cardURL){URL.revokeObjectURL(cardURL);cardURL=null}
  version++;
}
function library(key){
  const list=saved[key].map(canon);const isHeart=key==='heart';
  const tabs=`<div class="tabs"><button data-open="heart" aria-pressed="${isHeart}">${t('我的收藏','Favourites')}　${saved.heart.length}</button>
    <button data-open="try" aria-pressed="${!isHeart}">${t('试香清单','Sample list')}　${saved.try.length}</button></div>`;
  const entries=list.map(s=>`<div class="saved-entry">
    <a class="thumb" href="${gallery(s)}">${assets(s,'eager')}</a>
    <div class="saved-info"><a href="${gallery(s)}">${display(s)}</a><p>${noteNames(s).join(' / ')}</p>
    <div>${isHeart?`<button data-save="try" data-id="${s.id}"></button>`:`<button data-print="${s.id}">${icon('card',16)} ${t('保存风景卡','Postcard')}</button>`}</div></div>
    ${btn(`data-remove="${key}" data-id="${s.id}"`,'close',t('移除','Remove')+' '+name(s),'remove')}</div>`).join('');
  const empty=`<div class="empty">
    ${icon(isHeart?'heart':'list',32)}<h3>${isHeart?t('收藏一处风景','Save a landscape'):t('挑选想试的香气','Choose a fragrance')}</h3>
    <p>${isHeart?t('轻触香水旁的心形，留住喜欢的时刻。','Use the heart on a fragrance to keep it here.'):t('在香水详情中加入清单，随时比较香调。','Add scents from their detail pages to compare notes.')}</p>${link('#/archive',t('翻阅香气档案','Browse the collection'))}</div>`;
  const compare=list.length>1&&!isHeart?`<div class="compare"><h3>${t('香调对照','Compare notes')}</h3>
    <table><thead><tr><th>${t('时刻','Time')}</th>${list.map(s=>`<th>${s.time}</th>`).join('')}</tr></thead>
    <tbody>${levels().map((l,i)=>`<tr><th>${l}</th>${list.map(s=>`<td>${name(s.chapters[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
  openSheet('drawer',`<div class="drawer-head"><div class="eyebrow">Scent Atlas</div><h2 id="sheet-name">${t('我的香气','My scents')}</h2></div>
    ${tabs}${entries||empty}${compare}
    ${entries?`<div class="library-end">${link('#/archive',t('继续探索','Keep exploring'))}</div>`:''}
    <p class="unreleased">${t('清单保存在当前浏览器。概念香水尚未发售，暂不提供寄送。','Saved in this browser. Concept fragrances are not available for delivery.')}</p>`);
  syncSaved();
}
function save(key,id){
  const arr=saved[key], pos=arr.indexOf(id); const add=pos===-1;
  if(add)arr.push(id);else arr.splice(pos,1);
  const ok=write(key,arr);syncSaved();
  if(!sheet.open)toast((add?(key==='heart'?t('已收藏','Saved'):t('已加入试香清单','Added to sample list')):t('已移除','Removed'))+'　'+name(canon(id))+(ok?'':t(' · 仅本次有效',' · This visit only')));
}
function syncSaved(){
  const count=$('.lib sup');
  if(count)count.textContent=saved.heart.length||saved.try.length?'•':'';
  $$('.tabs [data-open]',sheet).forEach(tab=>{
    const kind=tab.dataset.open;
    tab.textContent=(kind==='heart'?t('我的收藏','Favourites'):t('试香清单','Sample list'))+'　'+saved[kind].length;
  });
  $$('[data-count]').forEach(el=>el.textContent='('+saved.try.length+')');
  $$('[data-save]').forEach(b=>{
    const key=b.dataset.save,s=canon(b.dataset.id),selected=saved[key].includes(s.id);
    b.setAttribute('aria-pressed',selected);
    if(key==='heart'){
      b.title=(selected?t('取消收藏','Unsave'):t('收藏','Save'))+' '+name(s);
      b.setAttribute('aria-label',b.title);
    }else{
      b.innerHTML=`${icon(selected?'tick':'plus',17)}${selected?t('已加入试香清单','In sample list'):t('加入试香清单','Add to sample list')}`;
      b.title=selected?t('从试香清单移除','Remove from sample list'):t('加入试香清单','Add to sample list');
    }
  });
}
function navSheet(){
  openSheet('drawer menu',`<h2 id="sheet-name">SCENT ATLAS</h2>
  <nav>${navigation()}</nav><button data-open="heart">${icon('heart')} ${t('我的香气','My scents')}</button>
  <button data-lang>${t('English','简体中文')}</button>`);
}
async function printCard(s){
  openSheet('postcard',`<h2 id="sheet-name">${t('风景卡','Postcard')} · ${s.time}</h2><div class="card-preview" role="status">${t('正在冲印…','Developing…')}</div>`);
  const id=version,view=$('.card-preview',sheet);
  try{
    const img=new Image();img.src=media(s.id+'Hero');await img.decode();
    const {url}=await window.makePostcard({image:img,id:s.id,index:scents.indexOf(s),time:s.time,cn:s.cn,en:s.en,notes:noteNames(s),poem:pair(s.poem),english:en});
    if(!sheet.open||id!==version){URL.revokeObjectURL(url);return}
    cardURL=url;
    view.innerHTML=`<img src="${url}" alt="${name(s)} ${s.time}"><a href="${url}" download="Scent-Atlas-${s.time.replace(':','')}.png" class="ink-btn">${t('保存风景卡','Save postcard')}　PNG</a>`;
  }catch(error){
    if(id!==version)return;
    view.innerHTML=`<img class="packshot" src="${media(s.id+'Hero')}" alt="${name(s)}"><a class="ink-btn" download="Scent-Atlas-${s.id}.webp" href="${media(s.id+'Hero')}">${t('保存风景原图','Save landscape image')}</a>`;
  }
}
function focusHeading(){
  const h=$('h1',main)||main;
  h.setAttribute('tabindex','-1');h.focus({preventScroll:true});
}
function mastTone(){
  const over=page==='home'||page==='about';
  mast.classList.toggle('solid',!over||scrollY>innerHeight*.72);
  mast.classList.toggle('moved',scrollY>44);
}
function remember(data,replace=false){
  const url=data.hash||location.hash||'#/';
  const state=replace?{...history.state,...data}:{...data};
  const pos=state.pos??0;
  history[replace?'replaceState':'pushState']({...state,pos},'',url);
  routeKey=url;
}
function render(pos,focus=false){
  dispose();closeSheet();
  routeKey=location.hash||'#/';
  const [,kind,slug]=routeKey.split('/');
  const incoming=canon(slug);
  page=['archive','scent','about','finder'].includes(kind)?kind:'home';
  scent=incoming||(page==='home'&&scents[lastScene])||scents[0];
  index=scents.indexOf(scent);
  if(incoming)lastScene=index;
  quiz=history.state?.quiz||[];
  document.documentElement.lang=t('zh-CN','en');
  document.body.dataset.page=page;
  document.documentElement.style.setProperty('--tone',scent.tone);
  document.title=({home:t('气味地形','Eau de paysage'),archive:t('香气档案','Collection'),about:t('品牌故事','Our story'),finder:t('寻香指南','Scent finder'),scent:name(scent)+' '+scent.time})[page]+' · SCENT ATLAS';
  header();foot.hidden=false;
  switch(page){
    case 'home':home();break;
    case 'archive':main.innerHTML=archive(scents,true)+invite();break;
    case 'scent':dossier();break;
    case 'about':about();break;
    case 'finder':finder();break;
  }
  syncSaved();
  if(focus)focusHeading();
  const destination=pos??(kind==='journey'?$('#story').offsetTop:0);
  window.scrollTo({top:destination,behavior:'instant'});
  mastTone();
  if(!reduce.matches&&focus)main.animate([{opacity:.25},{opacity:1}],{duration:410,easing:'ease-out'});
}
function navigate(hash){
  closeSheet();
  if(hash===routeKey&&page!=='finder'){window.scrollTo({top:0,behavior:motion()});return}
  remember({hash:routeKey,pos:scrollY,quiz:quiz.slice()},true);
  if(hash==='#/')lastScene=0;
  remember({hash,pos:0,quiz:[]});render(null,true);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('a,button');
  if(!b||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const d=b.dataset,has=k=>Object.hasOwn(d,k);
  const url=b.getAttribute('href')||'';
  if(url==='#main'){e.preventDefault();main.focus({preventScroll:true});return}
  if(url.startsWith('#/')){
    e.preventDefault();
    if(page==='home'&&url==='#/'&&b.closest('nav')){
      closeSheet();$('#story').scrollIntoView({behavior:motion()});return;
    }
    navigate(url);return
  }
  if(has('top')){window.scrollTo({top:0,behavior:motion()});return}
  if(has('close')){closeSheet();return}
  if(has('open')){d.open==='menu'?navSheet():library(d.open);return}
  if(has('lang')){
    const y=scrollY;
    en=!en;write('lang',en?'en':'zh');render(y);return;
  }
  if(has('save')){save(d.save,d.id);return}
  if(has('remove')){save(d.remove,d.id);library(d.remove);return}
  if(has('print')){printCard(canon(d.print));return}
  if(has('view')){
    $('.archive-grid').classList.toggle('as-list',d.view==='list');
    $$('[data-view]').forEach(el=>el.setAttribute('aria-pressed',el===b));
  }
});
sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet()});
sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
history.scrollRestoration='manual';
window.addEventListener('popstate',e=>{if(!location.hash||location.hash==='#/')lastScene=0;render(e.state?.pos,true)});
window.addEventListener('scroll',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(mastTone)},{passive:true});
reduce.addEventListener('change',()=>render(scrollY));
window.addEventListener('storage',()=>{
  saved={heart:getIds('heart'),try:getIds('try')};syncSaved();
  if(sheet.open&&$('.tabs',sheet))library($('.tabs [aria-pressed=true]',sheet).dataset.open);
});
const old={top:'#/',collection:'#/archive',story:'#/journey/rain',bottle:'#/scent/rain','note-top':'#/journey/rain','note-heart':'#/journey/rain','note-base':'#/journey/rain'};
if(old[location.hash.slice(1)])remember({hash:old[location.hash.slice(1)]},true);
render();
})();
