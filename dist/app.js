(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let motion,scene,liquid;
  const chapters = [...document.querySelectorAll('.chapter')];
  const chapterLinks = [...document.querySelectorAll('[data-chapter]')];
  function initMotion() {
    motion?.revert();
    scene?.destroy();
    liquid?.destroy();
    chapterLinks.forEach(a=>{a.onclick=null});
    document.body.classList.toggle('no-motion', reduced.matches || !window.gsap || !window.ScrollTrigger);
    if (reduced.matches || !window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    scene=window.createScentScene?.(document.querySelector('.journey-stage'),false);
    liquid=window.createBottleReveal?.(document.querySelector('.bottle-stage'));
    motion = gsap.context(() => {
      gsap.from('.hero-copy', {autoAlpha:0, y:25, duration:1.5, ease:'power2.out'});
      const opening=gsap.timeline({scrollTrigger:{trigger:'.hero',start:'top top',end:()=>'+='+innerHeight*.85,pin:true,scrub:.7}});
      opening.to('.hero-drop',{y:220,scaleY:1.25,scaleX:.75,autoAlpha:0,duration:.65,ease:'power2.in'},0)
        .fromTo('.hero-forest',{opacity:.2,scale:1.2},{opacity:1,scale:1.03,duration:1,ease:'none'},.15)
        .to('.hero-copy',{y:-35,duration:1,ease:'none'},0);
      gsap.from('.manifesto h2, .manifesto-body', {y:35,autoAlpha:0,stagger:.15,duration:1,scrollTrigger:{trigger:'.manifesto',start:'top 72%',once:true}});
      const travel={progress:0};
      let currentChapter=-1;
      const journey = gsap.timeline({onUpdate:()=>{scene?.setProgress(travel.progress);const index=travel.progress<.33?0:travel.progress<.69?1:2;if(currentChapter!==index){currentChapter=index;chapterLinks.forEach((a,i)=>{a.classList.toggle('active',i===index);a.setAttribute('aria-current',i===index?'step':'false')});document.querySelector('.journey-stage').dataset.note=String(index)}},scrollTrigger:{id:'forest-journey',trigger:'.scent-journey',start:'top top',end:()=>'+='+innerHeight*(matchMedia('(max-width:800px)').matches?3:4.2),pin:'.journey-stage',scrub:.4,anticipatePin:1}});
      journey.to(travel,{progress:1,duration:4,ease:'none'},0)
        .to('.track-line i',{scaleY:1,duration:4,ease:'none'},0)
        .to('.landscape img:first-child',{scale:1.17,xPercent:2,duration:1.6,ease:'none'},0)
        .to('.scene-moss',{autoAlpha:1,duration:.55},1.04)
        .to('.scene-cedar',{autoAlpha:1,duration:.55},2.48)
        .fromTo('.scent-word span:nth-child(1)',{xPercent:18,autoAlpha:0},{xPercent:-7,autoAlpha:.15,duration:.7},.08)
        .to('.scent-word span:nth-child(1)',{xPercent:-32,autoAlpha:0,duration:.5},1.04)
        .fromTo('.scent-word span:nth-child(2)',{xPercent:30,autoAlpha:0},{xPercent:0,autoAlpha:.17,duration:.65},1.4)
        .to('.scent-word span:nth-child(2)',{xPercent:-28,autoAlpha:0,duration:.45},2.48)
        .fromTo('.scent-word span:nth-child(3)',{xPercent:25,autoAlpha:0},{xPercent:0,autoAlpha:.15,duration:.65},2.8)
        .to('.chapter-one > *',{y:-45,autoAlpha:0,stagger:.035,duration:.28},.97)
        .set('.chapter-two',{autoAlpha:1},1.38)
        .fromTo('.chapter-two > *',{y:60,autoAlpha:0},{y:0,autoAlpha:1,stagger:.07,duration:.45,ease:'power3.out'},1.38)
        .to('.chapter-two > *',{y:-45,autoAlpha:0,stagger:.035,duration:.28},2.41)
        .set('.chapter-three',{autoAlpha:1},2.81)
        .fromTo('.chapter-three > *',{y:60,autoAlpha:0},{y:0,autoAlpha:1,stagger:.07,duration:.45,ease:'power3.out'},2.81);
      const compact=matchMedia('(max-width:800px), (max-height:759px)').matches;
      const clearing={progress:0};
      // On phones the tall composition flows normally instead of pinning beyond the viewport.
      const reveal=gsap.timeline({defaults:{ease:'sine.inOut'},onUpdate:()=>liquid?.setProgress(clearing.progress),scrollTrigger:{id:'bottle-reveal',trigger:'.bottle-reveal',start:compact?'top 55%':'top top',end:()=>compact?'+='+innerHeight*.75:'+='+innerHeight*1.8,pin:compact?false:'.bottle-stage',scrub:.5,anticipatePin:1}});
      reveal.addLabel('mist',0).addLabel('bottle',.45).addLabel('story',1.25)
        .to(clearing,{progress:1,duration:2.6,ease:'none'},'mist')
        .to('.bottle-intro',{autoAlpha:0,y:-18,duration:.55},.2)
        .fromTo('.bottle-image',{autoAlpha:0},{autoAlpha:1,duration:1.25},'bottle')
        .fromTo('.clearing-mist',{opacity:.85},{opacity:.15,duration:2},'mist')
        .fromTo('.product-copy',{autoAlpha:0,y:18},{autoAlpha:1,y:0,duration:.85},'story');
      gsap.from('.archive-item',{y:24,autoAlpha:0,stagger:.12,duration:.7,scrollTrigger:{trigger:'.archive-list',start:'top 85%',once:true}});
      chapterLinks.forEach((a,i)=>{a.onclick=e=>{e.preventDefault();const st=journey.scrollTrigger;window.scrollTo({top:st.start+(st.end-st.start)*[.12,.50,.86][i],behavior:'smooth'})}});
    });
    document.fonts.ready.then(()=>ScrollTrigger.refresh());
    window.addEventListener('load',()=>ScrollTrigger.refresh(),{once:true});
  }
  initMotion();reduced.addEventListener('change',initMotion);
  const responsive=matchMedia('(max-width:800px), (max-height:759px)');responsive.addEventListener('change',initMotion);
  const records={
    rain:{title:'雨后 04:17',eyebrow:'SCENT ARCHIVE / 01',description:'雨停之后，走进一片仍在呼吸的森林。清冽的佛手柑、湿润的苔藓，以及贴近皮肤的雪松。',notes:['佛手柑','苔藓','雪松'],availability:'实验香氛概念 · 尚未发售。这里呈现香气构想，暂不提供在线购买。'},
    coast:{title:'潮汐 06:32',eyebrow:'SCENT ARCHIVE / 02',description:'清晨的海岸，潮水刚刚退去。盐分落在皮肤上，空气里留着草本的清凉与浮木的气息。',notes:['海盐','鼠尾草','浮木'],availability:'香气灵感档案 · 系列构想中，尚未发售。'},
    sand:{title:'余温 19:08',eyebrow:'SCENT ARCHIVE / 03',description:'太阳落下，沙地仍存着白天的温度。微辛的粉红胡椒掠过鸢尾，最后沉入柔和的檀香。',notes:['粉红胡椒','鸢尾','檀香'],availability:'香气灵感档案 · 系列构想中，尚未发售。'}
  };
  const dialog=document.querySelector('#scent-dialog');let lastFocus;
  function openScent(key){const r=records[key];lastFocus=document.activeElement;document.querySelector('#dialog-title').textContent=r.title;document.querySelector('#dialog-eyebrow').textContent=r.eyebrow;document.querySelector('#dialog-description').textContent=r.description;document.querySelector('#dialog-availability').textContent=r.availability;const list=document.querySelector('#dialog-notes');list.replaceChildren();r.notes.forEach((note,i)=>{const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=['前调','中调','后调'][i];dd.textContent=note;row.append(dt,dd);list.append(row)});document.querySelector('.dialog-image').style.display=key==='rain'?'':'none';dialog.style.gridTemplateColumns=key==='rain'?'':'1fr';dialog.showModal()}
  document.querySelector('#discover-button').addEventListener('click',()=>openScent('rain'));
  document.querySelectorAll('[data-scent]').forEach(b=>b.addEventListener('click',()=>openScent(b.dataset.scent)));
  document.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
  document.querySelector('.dialog-return').addEventListener('click',()=>{dialog.close();document.querySelector('#story').scrollIntoView({behavior:reduced.matches?'instant':'smooth'})});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
  dialog.addEventListener('close',()=>lastFocus?.focus({preventScroll:true}));
})();
