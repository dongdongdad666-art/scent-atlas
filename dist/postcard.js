/* A 3:4 print, composed at export resolution regardless of the preview viewport. */
(() => {
  'use strict';
  const serif = 'Atlas, "Bodoni MT", Georgia, "Times New Roman", serif';
  const song = 'STSong, SimSun, "Songti SC", "Noto Serif CJK SC", serif';
  const sans = 'Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
  const editions = {
    rain:  { center: .748, ink: '#203d30', tone: '#586c5c', paper: [246,244,233] },
    coast: { center: .761, ink: '#193847', tone: '#506a74', paper: [243,243,236] },
    sand:  { center: .747, ink: '#563321', tone: '#86634d', paper: [249,242,227] }
  };

  // Leave the photograph untouched, with a little tooth in the paper around it.
  function paper(ctx, rgb) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 172;
    const brush = tile.getContext('2d');
    const texture = brush.createImageData(tile.width,tile.height);
    const data = texture.data;
    let seed = 4093;
    for (let i=0; i<data.length; i+=4) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      const n = (seed>>>29)-3;
      data[i]=rgb[0]+n; data[i+1]=rgb[1]+n; data[i+2]=rgb[2]+n; data[i+3]=255;
    }
    brush.putImageData(texture,0,0);
    ctx.fillStyle = ctx.createPattern(tile,'repeat');
    ctx.fillRect(0,0,1200,1600);
  }

  function photograph(ctx, image, center, x, y, width, height) {
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    if (!iw || !ih) throw new Error('Missing landscape image');
    const scale = Math.max(width/iw,height/ih);
    const sw = width/scale, sh = height/scale;
    const left = Math.min(iw-sw,Math.max(0,iw*center-sw*.601));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image,left,(ih-sh)/2,sw,sh,x,y,width,height);
  }

  window.makePostcard = async function makePostcard({ image, id, index, time, cn, en, notes, poem, english }) {
    const style = editions[id] || editions.rain;
    const number = String(index+1).padStart(2,'0');
    if (document.fonts?.load) {
      await Promise.allSettled([
        document.fonts.load('500 48px Atlas','SCENT ATLAS '+time),
        document.fonts.load('italic 500 48px Atlas',en)
      ]);
    }
    const page = document.createElement('canvas');
    page.width = 1200;
    page.height = 1600;
    const ctx = page.getContext('2d',{alpha:false});
    if (!ctx) throw new Error('Canvas is unavailable');
    paper(ctx,style.paper);
    photograph(ctx,image,style.center,64,139,1072,993);

    const setType = (family,size,slant='') => {
      const weight = family===serif ? '500' : '400';
      ctx.font = (slant ? slant+' ' : '')+weight+' '+size+'px '+family;
    };
    // Old-style figures have different ascenders and descenders in each time.
    // Align their visible outlines, not their em box.
    function text(str,x,mid,width,family,size,color,slant='',tracking=0,align='left') {
      setType(family,size,slant);
      const letters = Array.from(str);
      const span = () => tracking ? letters.reduce((n,c)=>n+ctx.measureText(c).width,0) +
        (letters.length-1)*tracking : ctx.measureText(str).width;
      const initialWidth = span();
      if (initialWidth>width) {
        tracking *= width/initialWidth;
        size *= width/initialWidth;
        setType(family,size,slant);
      }
      const m = ctx.measureText(str);
      const y = mid+((m.actualBoundingBoxAscent ?? size*.72)-(m.actualBoundingBoxDescent ?? size*.12))/2;
      const advance = span();
      if (align==='right') x -= advance;
      else if (align==='center') x -= advance/2;
      ctx.fillStyle=color;
      if (!tracking) ctx.fillText(str,x,y);
      else for (const glyph of letters) {
        ctx.fillText(glyph,x,y);
        x += ctx.measureText(glyph).width+tracking;
      }
      return advance;
    }

    text('SCENT ATLAS',64,76,510,serif,46,style.ink,'',4.8);
    text('EAU DE PAYSAGE',977,77,320,sans,22,style.tone,'',3.8,'right');
    ctx.fillRect(1012,62,1,29);
    text('N° '+number,1136,76,102,serif,37,style.ink,'italic',0,'right');

    setType(serif,244);
    const dial = ctx.measureText(time);
    const height = dial.actualBoundingBoxAscent + dial.actualBoundingBoxDescent || 200;
    text(time,56,1276,478,serif,244*Math.min(1,200/height),style.ink);
    if (english) {
      text(en,1136,1229,560,serif,69,style.ink,'italic',0,'right');
    } else {
      const subtitle = text(en,1136,1230,389,serif,48,style.ink,'italic',0,'right');
      text(cn,1136-subtitle-28,1227,145,song,61,style.ink,'',7,'right');
    }

    // Break on words in English or on full Chinese glyphs, never split a word.
    const copy = String(poem || '').trim().replace(/\s+/g,' ');
    const family = english ? serif : song;
    const size = english ? 38 : 32;
    const parts = english ? copy.split(' ') : Array.from(copy);
    setType(family,size);
    const join = english ? ' ' : '';
    let lines = [copy];
    if (ctx.measureText(copy).width>560 && parts.length>1) {
      let best = Infinity;
      for (let i=1; i<parts.length; i++) {
        const first = parts.slice(0,i).join(join), second = parts.slice(i).join(join);
        if (/^[，。；！？、…]/.test(second)) continue;
        const firstWidth = ctx.measureText(first).width;
        const secondWidth = ctx.measureText(second).width;
        const phrase = /[.!?，。！？,]$/.test(first) && Math.max(firstWidth,secondWidth)<=560;
        const score = Math.abs(firstWidth-secondWidth)-(phrase ? 170 : 0);
        if (score<best) { best=score; lines=[first,second]; }
      }
    }
    const longest = Math.max(...lines.map(s=>ctx.measureText(s).width));
    const adjusted = Math.min(size,size*560/Math.max(1,longest));
    lines.forEach((s,i)=>text(s,1136,1320+(i-(lines.length-1)/2)*47,560,
      family,adjusted,style.tone,'',0,'right'));

    ctx.fillStyle = style.tone;
    ctx.globalAlpha=.56;
    ctx.fillRect(64,1422,1072,1.6);
    ctx.globalAlpha=1;
    const labels = english ? ['TOP','HEART','BASE'] : ['前调','中调','后调'];
    const notesFace = english ? serif : song;
    const notesSize = english ? 41 : 35;
    const captionSize = 24;
    const gap = 21;
    const rows = labels.map((label,i)=>{
      setType(sans,captionSize);
      const labelWidth = Array.from(label).reduce((n,ch)=>n+ctx.measureText(ch).width,0) +
        (label.length-1)*3;
      setType(notesFace,notesSize);
      const width = labelWidth + gap + Math.min(210,ctx.measureText(notes[i]).width);
      return {label,labelWidth,width};
    });
    rows.forEach(({label,labelWidth,width},i)=>{
      const x = i===0 ? 64 : i===1 ? 600-width/2 : 1136-width;
      text(label,x,1507,130,sans,captionSize,style.tone,'',3);
      setType(notesFace,notesSize);
      const note = ctx.measureText(notes[i]);
      const baseline = english ? 1519 : 1518;
      const center = baseline-(note.actualBoundingBoxAscent-note.actualBoundingBoxDescent)*.5;
      text(notes[i],x+labelWidth+gap,center||1505,210,notesFace,notesSize,style.ink);
    });

    const blob = await new Promise((resolve,reject)=>{
      page.toBlob(file => file ? resolve(file) : reject(new Error('PNG export failed')), 'image/png');
    });
    return { blob, url:URL.createObjectURL(blob) };
  };
})();
