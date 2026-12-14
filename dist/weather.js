/* A transparent atmosphere layer. No image reads, WebGL contexts, or dependencies. */
(() => {
  'use strict';
  const owners = new WeakMap();
  const still = Object.freeze({ setScent() {}, burst() {}, destroy() {} });
  const { abs, ceil, cos, exp, max, min, PI, sin, sqrt } = Math;
  const clamp = x => min(1, max(0, x));
  const ease = x => x * x * (3 - 2 * x);
  const wrap = x => x - Math.floor(x);
  const styles = {
    rain:  { mist: '#c3d6c9', light: '#fff5ce', depth: .63, wind: .021, veil: .17 },
    coast: { mist: '#d2e5ed', light: '#fffef0', depth: .60, wind: -.036, veil: .14 },
    sand:  { mist: '#f1c592', light: '#ffda96', depth: .73, wind: .063, veil: .12 }
  };
  const valid = id => Object.prototype.hasOwnProperty.call(styles, id);
  const cache = new Map();

  function surface(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext('2d');
  }

  // One domain-warped cloud reused across all canvases. The edges taper to zero.
  function mistMask() {
    if (cache.has('mist')) return cache.get('mist');
    const w = 288, h = 128, ctx = surface(w, h);
    const image = ctx.createImageData(w, h);
    const random = Float32Array.from({ length: 4096 }, () => Math.random());
    const field = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y), u = ease(x-ix), v = ease(y-iy);
      const a = (ix+iy*64) & 4095;
      return (random[a]*(1-u) + random[(a+1)&4095]*u)*(1-v) +
             (random[(a+64)&4095]*(1-u) + random[(a+65)&4095]*u)*v;
    };
    for (let i = 0; i < w*h; i++) {
      const u = (i%w+.5)/w, v = (Math.floor(i/w)+.5)/h;
      let x = u*5 + .9*field(3*u, 3*v);
      let y = v*3 + 1.4*field(4*u+4, 3*v);
      let sum = 0, a = .54;
      for (let oct = 0; oct < 5; oct++) {
        sum += a * field(x,y);
        x = x*2.04 + 2.52;
        y = y*2.06 + .07;
        a *= .48;
      }
      const density = ease(clamp((sum-.24)*1.85));
      image.data[i*4+3] = 255 * sin(PI*u) * sin(PI*v)**2 * density;
    }
    ctx.putImageData(image, 0, 0);
    cache.set('mist', ctx.canvas);
    return ctx.canvas;
  }

  function spot(color, stops) {
    const ctx = surface(96,96);
    const glow = ctx.createRadialGradient(48,48,0,48,48,48);
    for (const [r, alpha] of stops) glow.addColorStop(r,color+alpha);
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,96,96);
    return ctx.canvas;
  }

  function textures(id) {
    if (cache.has(id)) return cache.get(id);
    const { mist, light } = styles[id];
    const cloud = surface(288,128);
    cloud.drawImage(mistMask(), 0, 0);
    cloud.globalCompositeOperation = 'source-in';
    cloud.fillStyle = mist;
    cloud.fillRect(0,0,288,128);
    const tex = {
      cloud: cloud.canvas,
      glow: spot(light, [[0,'ff'],[.26,'c0'],[.66,'30'],[1,'00']]),
      grain: spot(light, [[0,'ff'],[.17,'ef'],[.3,'60'],[.55,'18'],[1,'00']])
    };
    cache.set(id, tex);
    return tex;
  }

  window.createWeather = function createWeather(canvas, {
    id='rain', reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  } = {}) {
    owners.get(canvas)?.destroy();
    const ctx = !reduced && canvas?.getContext?.('2d', { alpha:true });
    if (!ctx) return still;
    let scent = valid(id) ? id : 'rain';
    const opacity = { rain:0, coast:0, sand:0 };
    opacity[scent] = 1;
    let visible = !window.IntersectionObserver, disposed = false;
    let frame = 0, prev = 0, clock = 0, w = 0, h = 0, unit = 0;
    let pointer = null, lastTouch = -10, press = 0, focus = 0;
    let px = 0, py = 0, tx = 0, ty = 0;
    let pulse = null;
    const particles = Array.from({length: 176}, () => ({
      x:Math.random(), y:Math.random(), z:Math.random(),
      phase:Math.random()*2*PI, rate:Math.random()*.68+.32
    }));

    function draw(tex, x, y, rx, ry, strength) {
      if (strength < .004 || rx <= 0 || ry <= 0) return;
      ctx.globalAlpha = min(strength,1);
      ctx.drawImage(tex, x-rx, y-ry, rx*2, ry*2);
    }

    function vapour(kind, strength, tex) {
      const { wind, depth, veil } = styles[kind];
      const t = clock;
      // Sheets at different focal depths travel across one another.
      for (let i=0; i<5; i++) {
        const phase = i*3.618;
        const near = i>2;
        const rise = sin(phase+t*.12)*.052;
        const u = .5 + .47*cos(phase) + .17*sin(phase*1.8 + t*wind*(near ? 3 : 1.7));
        const v = depth + (near ? .17 : -.06) + rise + .10*cos(phase);
        const rx = max(w*.54,unit*.72) * (1+.16*sin(phase*.9+t*.1));
        const ry = h*(kind==='rain' ? .31 : kind==='coast' ? .20 : .155);
        draw(tex.cloud,u*w,v*h,rx,ry,strength*veil*(.82+.18*sin(t*.26+phase)));
      }
    }

    function motes(kind, strength, tex) {
      const scale = max(.78,min(1.4,unit/720));
      const wind = styles[kind].wind;
      const n = min(particles.length,ceil((kind==='rain' ? 95 : 158)*min(1.1,sqrt(w*h)/980)));
      const t = clock;
      const reach = unit*.24;
      for (let i=0; i<n; i++) {
        const p = particles[i];
        const speed = .45 + p.z;
        const phase = p.phase + t*p.rate;
        let x = (wrap(p.x + wind*t*speed)*1.1-.05)*w;
        let y, size = (.95+2.4*p.z)*scale, aspect=1;
        let a = .20+.13*cos(phase*2.1);
        if (kind==='rain') {
          if (i%10===0) {
            // A few drops shaken loose after the rain, with accelerating fall.
            const age = wrap(p.y + t*(.13+.06*p.rate));
            if (age>.27) continue;
            const u = age/.27;
            y = h*(p.x*.57 + .10 + .29*u*u);
            a = sin(PI*u)*.37;
            size = scale*(1.3 + p.z);
            aspect = 1+2.6*u;
          } else {
            x += unit*.03*sin(phase*.7);
            y = h*wrap(p.y - t*.014*speed) + unit*.027*sin(phase);
            a *= .57+.7*p.z;
          }
        } else if (kind==='coast') {
          // Little patches of short-lived reflection, suspended in horizontal bands.
          const band = p.y*p.y;
          const wave = sin(t*.86 + p.x*18 + band*9);
          y = (.56 + band*.26 + .027*wave + .014*sin(phase))*h;
          x = (p.x+.016*sin(phase*1.3))*w;
          size *= (1+band*.8);
          aspect = .45;
          a = (.15+.32*p.z)*max(0,sin(phase*2.7+wave))**3;
        } else {
          const gust = sin(phase*.54+5*x/w);
          x += .04*unit*sin(t*.62+p.y*19);
          y = h*(.38+.53*p.y+.065*gust+.03*sin(t*.97+p.x*6));
          size *= .87;
          aspect = .65;
          a *= (.45+p.z)*(1+.26*gust);
        }
        if (a<.01) continue;
        // A locally deflected trajectory relaxes as the air settles.
        if (focus>.01) {
          const dx = x-px, dy = y-py;
          const q = 1-(dx*dx+dy*dy)/(reach*reach);
          if (q>0) {
            const k = q*q*focus*(.55+press*.8);
            x += (dx-dy*.42)*k;
            y += (dy+dx*.42)*k;
            a += .28*k;
          }
        }
        const outOfFocus = i%13===1;
        if (outOfFocus) { size*=2; a*=.33; }
        draw(outOfFocus ? tex.glow : tex.grain,x,y,size,size*aspect,a*strength);
      }
    }

    function exhale() {
      const age = (clock - pulse.start)/1.85;
      if (age>=1) { pulse = null; return; }
      const tex = textures(pulse.kind);
      const power = (1-age)**2;
      const phase = 1-power, r = unit*(.05+phase*.34);
      const x = pulse.x*w, y = pulse.y*h;
      const air = styles[pulse.kind].wind*phase*w*1.6;
      ctx.globalCompositeOperation = 'destination-out';
      draw(tex.glow,x,y,r,r,power);
      ctx.globalCompositeOperation = 'source-over';
      draw(tex.glow,x,y,r*.86,r*.86,power*.15);
      for (let i=0;i<3;i++) {
        const theta = i*2.09+age;
        draw(tex.cloud,x+air+cos(theta)*r*.42,y+sin(theta)*r*.37-r*.25,r,r*.65,.27*power);
      }
      for (let i=0;i<53;i++) {
        const { phase:theta, z, rate } = particles[i];
        const radius = r*rate;
        const size = (.7+z)*max(1.5,unit/330);
        const sx = x+air+cos(theta+age*.64)*radius;
        const sy = y+sin(theta+age*.64)*radius*.70-r*.24+unit*age*age*.26;
        draw(tex.grain,sx,sy,size,size*(.62+z*.5),power*(.4+z*.52));
      }
    }

    function step(now) {
      frame = 0;
      if (!running()) return;
      frame = requestAnimationFrame(step);
      const elapsed = now-prev;
      const interactive = pointer || focus>.18 || pulse || opacity[scent]<.99;
      if (prev && elapsed<(interactive ? 16 : 39)) return;
      const dt = prev ? min(elapsed*.001,.09) : .017;
      prev = now;
      clock += dt;
      if (pointer) {
        const rect = canvas.getBoundingClientRect();
        const u = (pointer.clientX-rect.left)/rect.width;
        const v = (pointer.clientY-rect.top)/rect.height;
        if (u>=0 && u<=1 && v>=0 && v<=1) {
          tx = u*w; ty = v*h;
          if (focus<.02) { px=tx; py=ty; }
          lastTouch = clock;
          if (pointer.buttons) press = 1;
        }
        pointer = null;
      }
      px += (tx-px)*(1-exp(-dt*12));
      py += (ty-py)*(1-exp(-dt*12));
      const touching = clock-lastTouch<.35;
      focus += (Number(touching)-focus)*(1-exp(-dt*(touching ? 9 : 1.95)));
      press *= exp(-dt*3);
      ctx.clearRect(0,0,w,h);
      for (const key in opacity) {
        const target = +(key===scent);
        const value = opacity[key]+(target-opacity[key])*(1-exp(-dt*5.3));
        opacity[key] = abs(value-target)<.01 ? target : value;
        if (opacity[key]) vapour(key,opacity[key],textures(key));
      }
      // Carve once after the layers have blended so a transition never doubles
      // the pointer effect or accidentally erases the airborne particles.
      if (focus > .01) {
        const r = unit*(.24+.11*press), tex = textures(scent);
        ctx.globalCompositeOperation = 'destination-out';
        draw(tex.glow,px,py,r,r,focus);
        ctx.globalCompositeOperation = 'source-over';
        draw(tex.glow,px,py,r*.87,r*.87,.044*focus);
      }
      for (const key in opacity) {
        if (opacity[key]) motes(key,opacity[key],textures(key));
      }
      if (pulse) exhale();
      ctx.globalAlpha = 1;
    }

    function running() { return !disposed && visible && !document.hidden && w>0 && h>0; }
    function update() {
      if (running()) {
        if (!frame) frame = requestAnimationFrame(step);
      } else {
        cancelAnimationFrame(frame);
        frame = prev = focus = press = 0;
        pulse = pointer = null;
        lastTouch = -10;
      }
    }
    function fit() {
      if (disposed) return;
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      unit = min(w,h);
      if (unit>0) {
        const ratio = min(window.devicePixelRatio || 1,1.5,1450/max(w,h),sqrt(900000/(w*h)));
        const cw = max(1,Math.round(w*ratio)), ch = max(1,Math.round(h*ratio));
        if (canvas.width!==cw) canvas.width = cw;
        if (canvas.height!==ch) canvas.height = ch;
        ctx.setTransform(cw/w,0,0,ch/h,0,0);
      }
      update();
    }
    function point(event) {
      if (running() && event.isPrimary!==false) {
        const {clientX,clientY,buttons} = event;
        pointer = {clientX,clientY,buttons};
      }
    }
    const io = window.IntersectionObserver ? new IntersectionObserver(entries => {
      visible = entries[entries.length-1].isIntersecting;
      update();
    }) : null;
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    if (!ro) window.addEventListener('resize',fit);
    ro?.observe(canvas);
    io?.observe(canvas);
    window.addEventListener('pointermove',point,{passive:true});
    window.addEventListener('pointerdown',point,{passive:true});
    document.addEventListener('visibilitychange',update);
    fit();
    const controller = {
      setScent(next) {
        if (disposed || !valid(next) || scent===next) return;
        scent = next;
        if (!running()) for (const key in opacity) opacity[key] = +(key===scent);
      },
      burst(x=.5,y=.5) {
        if (disposed || !Number.isFinite(x) || !Number.isFinite(y)) return;
        pulse = { kind:scent, start:clock, x:clamp(x), y:clamp(y) };
      },
      destroy() {
        if (disposed) return;
        disposed = true;
        update();
        io?.disconnect();
        ro?.disconnect();
        if (!ro) window.removeEventListener('resize',fit);
        document.removeEventListener('visibilitychange',update);
        window.removeEventListener('pointermove',point);
        window.removeEventListener('pointerdown',point);
        ctx.clearRect(0,0,w,h);
        owners.delete(canvas);
      }
    };
    owners.set(canvas,controller);
    return controller;
  };
})();
