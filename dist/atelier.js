/* SCENT ATLAS — optical flacon viewer
 * Local geometry, a photographed glass reference, generated paper and a live
 * landscape reflection. No loader, build step or third-party rendering engine.
 */
(() => {
  'use strict'
  const GLASS = window.ATLAS_MEDIA?.['bottle-cutout'] || 'assets/bottle-cutout.webp'
  const TAU = Math.PI * 2
  const sat = v => Math.max(0, Math.min(1, v))
  const ease = v => (v = sat(v), v * v * (3 - 2 * v))
  const tones = {
    rain: [0.905, 0.84, 0.63],
    coast: [0.61, 0.827, 0.864],
    sand: [0.884, 0.574, 0.314]
  }
  const blank = (width, height) => Object.assign(document.createElement('canvas'), {width, height})
  function seeded(seed) {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  }
  const papers = new Map()
  function makePaper(time) {
    if (papers.has(time)) return papers.get(time)
    const c = blank(1024, 704), ctx = c.getContext('2d')
    const texture = ctx.createImageData(c.width, c.height), px = texture.data, random = seeded(7209)
    for (let i = 0; i < px.length; i += 4) {
      const x = (i / 4) % c.width, y = (i / 4) / c.width
      const grain = (random() + random() - 1) * 13 + .58 * Math.cos(y * .046 + x * .05)
      const value = 245 - x * .007 - y * .003 + grain
      px[i] = value + 4
      px[i + 1] = value
      px[i + 2] = value - 10
      px[i + 3] = 255
    }
    ctx.putImageData(texture, 0, 0)
    for (let i = 0; i < 3600; i++) {
      const x = random() * c.width, y = random() * c.height
      ctx.lineWidth = random() * 3 + .3
      ctx.strokeStyle = random() > .36 ? 'rgba(255,255,249,.27)' : 'rgba(99,68,44,.045)'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (random() - .7) * 12, y + random() * 9)
      ctx.stroke()
    }
    ctx.fillStyle = '#231d19'
    ctx.textBaseline = 'middle'
    function line(text, size, track, y) {
      ctx.font = size + 'px "Times New Roman",Times,serif'
      const widths = Array.from(text, letter => ctx.measureText(letter).width)
      let x = (c.width - widths.reduce((a, w) => a + w, 0) - (text.length - 1) * track) / 2
      widths.forEach((width, i) => {
        ctx.fillText(text[i], x, y)
        x += width + track
      })
    }
    line('SCENT ATLAS', 87, 14, 284)
    line(time, 86, 10, 492)
    if (papers.size > 5) papers.clear()
    papers.set(time, c)
    return c
  }

  // All measurements are fractions of the assembled height, with y pointing
  // upwards. A ring is swept around each section, including the rolled edges.
  function geometry() {
    const data = [], pi = Math.PI
    let last
    function ring(points) {
      if (last) {
        for (let i = 0; i < points.length; i++) {
          const j = (i + 1) % points.length
          data.push(...last[i], ...points[i], ...points[j], ...last[i], ...points[j], ...last[j])
        }
      }
      last = points
    }
    function square(y, squeeze, slope) {
      const pts = [], w = .223 - squeeze, d = .104 - squeeze, radius = .021 - squeeze
      for (let j = 0; j < 4; j++) {
        const x = (j === 0 || j === 3 ? 1 : -1) * (w - radius)
        const z = (j < 2 ? 1 : -1) * (d - radius)
        for (let k = 0; k <= 12; k++) {
          const theta = (j + k / 12) * pi / 2
          const a = Math.cos(theta), b = Math.sin(theta)
          pts.push([x + radius * a, y, z + radius * b,
            a * Math.cos(slope), Math.sin(slope), b * Math.cos(slope), 0])
        }
      }
      ring(pts)
    }
    for (const upper of [false, true]) {
      const r = upper ? .014 : .017
      for (let j = 0; j <= 9; j++) {
        const t = (upper ? j / 9 : j / 9 - 1) * pi / 2
        square((upper ? .242 - r : -.5 + r) + r * Math.sin(t), r * (1 - Math.cos(t)), t)
      }
    }
    function plate(y, dir, w, d) {
      const pt = (x,z) => [x,y,z,0,dir,0,0]
      data.push(...pt(w,d),...pt(-w,d),...pt(w,-d), ...pt(-w,d),...pt(-w,-d),...pt(w,-d))
    }
    plate(.242,1,.209,.09)
    plate(-.5,-1,.206,.087)
    function cylinder(y1, y2, radius, radiusEdge, material, steps = 72) {
      last = null
      const draw = (y, r, angle) => {
        const pts = []
        for (let i = 0; i < steps; i++) {
          const a = Math.cos(i * TAU / steps), b = Math.sin(i * TAU / steps)
          pts.push([a*r,y,b*r,a*Math.cos(angle),Math.sin(angle),b*Math.cos(angle),material])
        }
        ring(pts)
      }
      draw(y1, 0, -pi/2)
      for (const top of [false, true]) {
        for (let k = 0; k <= 4; k++) {
          const a = (top ? k/4 : k/4-1) * pi/2
          draw((top ? y2-radiusEdge : y1+radiusEdge) + Math.sin(a)*radiusEdge,
            radius - radiusEdge*(1-Math.cos(a)), a)
        }
      }
      draw(y2, 0, pi/2)
    }
    cylinder(.241,.25,.087,.0018,2)
    cylinder(.249,.307,.064,.003,2)
    cylinder(.306,.316,.022,.001,2)
    cylinder(.315,.371,.041,.003,3)
    cylinder(.248,.5,.111,.006,1,96)
    return new Float32Array(data)
  }

  const glassVertex = `
  attribute vec3 p,n;
  attribute float kind;
  uniform vec4 camera,play;
  varying vec3 localPos, normal, worldPos;
  varying float part;
  vec3 rot(vec3 v){
    vec2 a = vec2(cos(camera.x),sin(camera.x));
    vec2 b = vec2(cos(camera.y),sin(camera.y));
    vec3 q=vec3(dot(v.xz,a),v.y,dot(v.xz,vec2(-a.y,a.x)));
    return vec3(q.x,dot(q.yz,vec2(b.x,-b.y)),dot(q.yz,b.yx));
  }
  void main(){
    localPos=p;
    part=kind;
    vec3 pos=p;
    if(kind>.5 && kind<1.5) pos.y+=.037*play.z;
    if(kind>2.5) pos.y-=.008*min(1.,play.z*play.z*play.z);
    worldPos=rot(pos);
    normal=rot(n);
    gl_Position=vec4(worldPos.xy*camera.zw,-worldPos.z,1.-worldPos.z*.087);
  }`
  const glassFragment = `
  precision highp float;
  varying vec3 localPos,normal,worldPos;
  varying float part;
  uniform sampler2D film,paper,room;
  uniform vec4 camera,play,light;
  uniform vec3 tint;
  uniform vec2 maps;

  float lum(vec3 col){return dot(col,vec3(.2126,.7152,.0722));}
  float beam(float x,float width){float a=x/width;return 1./(1.+a*a);}
  float strip(float x,float w,float b){return 1.-smoothstep(w,w+b,abs(x));}
  float sdRect(vec2 pos,vec2 halfSize,float r){
    vec2 q=abs(pos)-(halfSize-r);
    return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
  }
  vec3 scene(vec2 uv){
    vec3 c=texture2D(room,clamp(uv,vec2(.004),vec2(.996))).rgb;
    return mix(vec3(.48,.55,.50)+.15*sin(uv.x*13.+uv.y),c,maps.y);
  }
  void main(){
    vec3 N=normalize(normal);
    if(N.z < -0.025) discard;
    vec3 q=localPos, w=worldPos;
    vec3 view=normalize(vec3(-w.xy*.087,1.));
    float ndv=clamp(dot(N,view),0.,1.);
    float rim=pow(1.-ndv,3.);
    float alpha=1.;
    float clock=play.x;
    float sweep=play.w;
    float lamp=light.x*.28 + .044*sin(clock*.79);
    float sweepPos=w.x-.26*w.y-sweep;
    float glint=beam(sweepPos,.017)*light.w;
    vec3 reflected=reflect(-view,N);
    vec3 garden=scene(.5+vec2(reflected.x*.47,-reflected.y*.48)+vec2(.08*sin(clock*.3),0.));
    vec3 col;
    if(part>.5) {
      float x=N.x-lamp*.46;
      float left=strip(x+.52,.095,.13)*(.39+.46*beam(x+.56,.13));
      float right=strip(x-.785,.012,.052)*.69;
      float sparkle=.4*strip(x+.70,.002,.012)+.16*strip(x-.35,.001,.009);
      float band=left+right+sparkle+.045*beam(x-.55,.35);
      float roll=beam(abs(N.y)-.37,.14);
      if(part<1.5){
        float cutoff=.236+play.z*.285;
        if(q.y<cutoff) discard;
        col=vec3(.013,.015,.016)+vec3(1.,.973,.948)*band;
        col+=garden*(.031+.20*rim)+.34*rim+.66*roll+glint*.47;
        col+=vec3(.86,.77,.61)*beam(q.y-cutoff,.002)*play.z;
        col*=1.-.42*beam(q.y-.251,.003);
        col+=vec3(.16,.145,.11)*beam(q.y-.255,.001);
      }else{
        col=mix(vec3(.78,.71,.6),vec3(.72,.74,.75),step(2.5,part));
        col*=.55+.7*sin(N.x*6.+.35)*.49+.91*band+.5*roll;
        col+=vec3(.36)*beam(N.x-.21,.098);
        if(part>2.5 && q.z>.0){
          float nozzle=length(q.xy-vec2(0.,.344));
          col=mix(col,vec3(.078),1.-smoothstep(.0075,.0095,nozzle));
          col+=.42*beam(nozzle-.010,.0018);
        }
      }
    }else{
      // Screen rays through a shallow rectangular vessel: near normal incidence
      // transmits the scene; the rolled edge reflects a wider band of the room.
      float ax=abs(q.x), az=abs(q.z);
      float side=smoothstep(-.007,.007,(ax-.223)-(az-.104));
      float u=mix(q.x/.223,q.z/.104,side);
      float sideView=mix(abs(cos(camera.x)),abs(sin(camera.x)),side);
      float edge=abs(u);
      float wave=play.y*u+.00155*sin(u*3.+clock*2.7)*min(1.,abs(play.y)*70.);
      float level=.195+wave;
      float h=q.y;
      float texY=h-wave*smoothstep(.03,.195,h)*(1.-smoothstep(.202,.226,h));
      float edgeTaper=.70*smoothstep(.63,1.,edge);
      float tx=512.+u*322.;
      float ty=751.-texY*1456.;
      // Sample clear central stock, leaving the tube and paper to the shader.
      float cx=mix(512.,548.,smoothstep(860.,1328.,ty));
      if(ty>464. && ty<1331. && abs(tx-cx)<35.) tx=cx-38.;
      if(abs(tx-512.)<207. && ty>585. && ty<894.) ty=894.;
      vec4 stock=texture2D(film,vec2(tx,ty)/vec2(1024.,1536.));
      // Optical wall, sculpted base, moving meniscus.
      float inner=sdRect(vec2(u*.223,h+.101),vec2(.175+.009*h,.305),.037);
      float liquid=(1.-smoothstep(-.012,.019,inner))*(1.-smoothstep(.002,.012,h-level));
      float yS=sin((h+.5)*4.8);
      vec2 refracted=.5+vec2(-w.x*1.42,-w.y*.72);
      refracted+=vec2((u*u*u)*.135+.32*reflected.x,.13*reflected.y);
      refracted.x+=.082*sin(camera.x*.95)+.018*light.x;
      vec3 landscape=scene(refracted);
      vec3 sky=vec3(.64,.68,.64)+.37*garden;
      float brightness=lum(stock.rgb);
      vec3 glass=mix(sky,vec3(brightness)+.27*(stock.rgb-brightness),stock.a*maps.x);
      vec3 illuminated=tint+(vec3(brightness)-.829)*1.13;
      vec3 synthetic=tint*(.955+.04*yS)+.10*beam(u+.61,.14);
      vec3 fluid=mix(synthetic,illuminated,stock.a*maps.x);
      col=mix(glass,fluid,liquid);
      col=mix(col,landscape,(.46-.393*liquid)*(.7+.3*sideView));
      col*=.75+.25*sideView;
      col=mix(col,landscape,.13*side*(1.-sideView));
      col+=.031*liquid*beam(w.y-light.z,.11);
      col+=.09*(.6+light.y)*beam(u+.71,.09);
      col+=.065*strip(u-.56+lamp,.042,.15);
      col+=.07*strip(u+.66+lamp,.013,.033);
      float wall=beam(inner,.0025);
      col+=.18*wall-.17*beam(inner+.007,.002);
      col+=.3*beam(h-level,.0016)*strip(u,.795,.025);
      col-=.27*beam(h-level+.003,.0011)*strip(u,.775,.025);
      col+=.32*beam(h+.467,.004)+.33*beam(h-.230,.003);
      col-=.18*beam(h+.477,.003);
      col+=.12*beam(h+.485,.003);
      col+=.1*beam(u-.955,.009)+.23*beam(u+.945,.012);
      float angle=abs(N.x)*.83+.21*abs(N.y);
      float studio=.69*strip(angle-.545-lamp*.4,.035,.07);
      studio+=.86*beam(angle-.859,.018)+.56*beam(angle-.384,.031);
      studio+=.68*beam(abs(N.y)-.364,.085);
      col=mix(col,garden,(.072+.51*rim+.095*side)*(.63+.37*edgeTaper));
      col+=studio*(.09+.91*max(smoothstep(.888,.976,edge),abs(N.y)));
      col+=.33*rim+.16*glint+.09*beam(sweepPos,.065)*light.w;
      // Internal dip tube modelled in screen projection, behind the front label.
      float tube=abs(w.x-.018*smoothstep(.07,.39,-h)*cos(camera.x));
      col+=(-.13*beam(tube-.004,.0013)+.095*beam(tube-.002,.0018))*
        (1.-smoothstep(.205,.213,h))*smoothstep(-.4,-.39,h);
      alpha=.91+.085*liquid+.09*rim;
      if(q.z > .103){
        vec2 inset=q.xy-vec2(0.,.008);
        float d=sdRect(inset,vec2(.135,.093),.002);
        col*=1.-.28*beam(d-.0008,.0015);
        if(d<0.){
          vec2 uv=inset/vec2(.270,-.186)+.5;
          col=texture2D(paper,uv,-.45).rgb;
          col*=.71+.29*sideView;
          col+=.052*glint+.025*(lamp+.25);
          col+=.057*beam(d+.001,.001);
          alpha=1.;
        }
      }else if(q.z<-.103){
        float d=sdRect(q.xy-vec2(0.,.008),vec2(.135,.093),.003);
        col=mix(col,vec3(.98,.95,.89),.41*(1.-smoothstep(-.001,.003,d)));
      }
    }
    gl_FragColor=vec4(clamp(col,0.,1.)*min(alpha,1.),min(alpha,1.));
  }`

  const sprayVertex = `
  attribute vec4 seed;
  uniform vec4 jet;
  uniform vec4 camera;
  varying mediump float density;
  void main(){
    float life=jet.x-seed.w*.28;
    float f=clamp(life,0.,1.);
    float radius=.025+.22*sqrt(seed.y);
    float speed=.65+.6*seed.z;
    float travel=1.-exp(-f*speed*4.);
    vec2 spread=vec2(.285+cos(seed.x)*radius,
      .11+sin(seed.x)*radius*.71);
    vec2 pos=vec2(.04*sin(camera.x),.337-.04*camera.y*cos(camera.x));
    pos+=spread*travel;
    pos.y+=.05*f+.033*f*sin(seed.x*5.+f*8.);
    gl_Position=vec4(pos*camera.zw,0.,1.);
    density=smoothstep(0.,.03,life)*(1.-smoothstep(.12,1.,f));
    density*=.28+.55*seed.y;
    gl_PointSize=max(1.,jet.y*(.006+seed.z*.018)*(.64+.46*f));
  }`
  const sprayFragment = `
  precision mediump float;
  varying mediump float density;
  void main(){
    float d=length(gl_PointCoord-.5)*2.;
    float a=.86*(1.-smoothstep(.0,.25,d))+.12*(1.-smoothstep(.0,1.,d));
    gl_FragColor=vec4(1.,.982,.908,a*density);
  }`
  function particles() {
    const data=[], random=seeded(167)
    for(let i=0;i<1430;i++) data.push(random()*TAU,random(),random(),random())
    return new Float32Array(data)
  }
  let mesh, drops
  function createOptics(gl) {
    const cleanups=[]
    function shader(type,text) {
      const sh=gl.createShader(type)
      gl.shaderSource(sh,text)
      gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
      return sh
    }
    function program(vs,fs,vertices,names) {
      const prog=gl.createProgram()
      const pair=[shader(gl.VERTEX_SHADER,vs),shader(gl.FRAGMENT_SHADER,fs)]
      pair.forEach(s=>gl.attachShader(prog,s))
      gl.linkProgram(prog)
      pair.forEach(s=>gl.deleteShader(s))
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog))
      const buffer=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
      const attrs=Object.entries(names).map(([name,size])=>[gl.getAttribLocation(prog,name),size])
      const stride=Object.values(names).reduce((a,b)=>a+b)
      const cache={}
      cleanups.push(()=>{gl.deleteProgram(prog);gl.deleteBuffer(buffer)})
      return {
        use() {
          gl.useProgram(prog)
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
          let offset=0
          for(const [id,size] of attrs) {
            gl.enableVertexAttribArray(id)
            gl.vertexAttribPointer(id,size,gl.FLOAT,false,stride*4,offset)
            offset+=size*4
          }
        },
        draw(type) {
          gl.drawArrays(type,0,vertices.length/stride)
          for(const [id] of attrs) gl.disableVertexAttribArray(id)
        },
        u(name){return cache[name]||(cache[name]=gl.getUniformLocation(prog,name))}
      }
    }
    const body=program(glassVertex,glassFragment,mesh||(mesh=geometry()),{p:3,n:3,kind:1})
    const cloud=program(sprayVertex,sprayFragment,drops||(drops=particles()),{seed:4})
    body.use()
    const textures=['film','paper','room'].map((name,i)=>{
      const tex=gl.createTexture()
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.uniform1i(body.u(name),i)
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE)
      for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]))
      cleanups.push(()=>gl.deleteTexture(tex))
      return tex
    })
    function upload(i,img) {
      if(!img || !(img.naturalWidth || img.width)) return 0
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,textures[i])
      try {
        if(i===1) {
          const c=blank(1024,1024)
          c.getContext('2d').drawImage(img,0,0,1024,1024)
          img=c
        }
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
        if(i===1) {
          gl.generateMipmap(gl.TEXTURE_2D)
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        }
        return 1
      } catch {
        // Local file URLs or untrusted image origins may not be readable by WebGL.
        return 0
      }
    }
    let hasGlass=0,hasRoom=0
    return {
      glass(img){hasGlass=upload(0,img)},
      label(img){upload(1,img)},
      room(img){
        hasRoom=0
        if(!img || !img.naturalWidth) return
        const c=blank(256,160), ctx=c.getContext('2d')
        ctx.drawImage(img,0,0,c.width,c.height)
        hasRoom=upload(2,c)
      },
      frame(f) {
        const {yaw,pitch,sx,sy,now,wave,lift,glint,lightX,lightY,note,shine,tint,mist,height}=f
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
        gl.clearColor(0,0,0,0)
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        gl.enable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        body.use()
        gl.uniform4f(body.u('camera'),yaw,pitch,sx,sy)
        gl.uniform4f(body.u('play'),now,wave,lift,glint)
        gl.uniform4f(body.u('light'),lightX,lightY,note,shine)
        gl.uniform3fv(body.u('tint'),tint)
        gl.uniform2f(body.u('maps'),hasGlass,hasRoom)
        body.draw(gl.TRIANGLES)
        if(mist>0 && mist<1.28) {
          gl.disable(gl.DEPTH_TEST)
          gl.enable(gl.BLEND)
          gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
          cloud.use()
          gl.uniform4f(cloud.u('camera'),yaw,pitch,sx,sy)
          gl.uniform4f(cloud.u('jet'),mist,height,0,0)
          cloud.draw(gl.POINTS)
        }
      },
      destroy(){cleanups.forEach(fn=>fn())}
    }
  }

  // Canvas projection for devices with no hardware context. Two neighbouring
  // faces remain visible during a turn. The paper belongs only to the front.
  function createInk(ctx) {
    let glass, label, room
    function linear(start, end, stops) {
      const g=ctx.createLinearGradient(start,0,end,0)
      stops.forEach(([k,c])=>g.addColorStop(k,c))
      return g
    }
    function box(x,y,w,h,r) {
      ctx.beginPath()
      if(ctx.roundRect) ctx.roundRect(x,y,w,h,r)
      else ctx.rect(x,y,w,h)
    }
    function frame(f) {
      const {width,height}=ctx.canvas
      ctx.clearRect(0,0,width,height)
      ctx.save()
      ctx.translate(width/2,height/2)
      ctx.scale(f.height/1000,f.height/1000)
      const c=Math.cos(f.yaw), s=Math.sin(f.yaw)
      const wide=Math.abs(c)*446, slim=Math.abs(s)*208
      const left=Math.sign(c*s) || 1
      const tilt=f.pitch*ease(Math.min(slim,wide)/64)
      const x0=-(wide+slim)/2
      const tone=f.tint.map(t=>Math.round(t*255)).join(',')
      function face(x,width,isFront,isWide) {
        if(width<.5) return
        ctx.save()
        ctx.translate(x+width/2,tilt*(isWide ? Math.abs(c)*104 : Math.abs(s)*223))
        ctx.transform(width/446,isWide?-tilt*s*Math.sign(c):tilt*c*Math.sign(s)*.46,0,1,0,0)
        box(-223,-242,446,742,16)
        ctx.save()
        ctx.clip()
        if(room?.naturalWidth) {
          ctx.globalAlpha=.48
          ctx.drawImage(room,-660-s*124,-360,1230,880)
        }
        if(glass?.naturalWidth) {
          ctx.globalAlpha=.84
          ctx.drawImage(glass,188,396,648,1080,-223,-242,446,742)
          // Reconstruct the uncluttered interior behind the front paper.
          ctx.globalAlpha=1
          ctx.drawImage(glass,308,936,409,183,-141,-109,282,212)
        } else {
          ctx.fillStyle='rgba(235,241,235,.67)'
          ctx.fillRect(-224,-242,448,742)
        }
        ctx.globalAlpha=1
        ctx.beginPath()
        ctx.moveTo(-180,-195-f.wave*1000)
        ctx.lineTo(180,-195+f.wave*1000)
        ctx.lineTo(170,332)
        ctx.quadraticCurveTo(170,400,115,400)
        ctx.lineTo(-115,400)
        ctx.quadraticCurveTo(-170,400,-170,332)
        ctx.closePath()
        ctx.fillStyle=linear(-179,179,[[0,'rgba(255,255,251,.42)'],[.08,'rgba('+tone+',.89)'],[.5,'rgba('+tone+',.86)'],[.91,'rgba('+tone+',.94)'],[1,'rgba(255,255,250,.53)']])
        ctx.fill()
        ctx.strokeStyle='rgba(75,51,32,.29)'
        ctx.lineWidth=2
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(1,-220)
        ctx.quadraticCurveTo(-5,248,22,394)
        ctx.lineWidth=7
        ctx.strokeStyle='rgba(74,53,32,.14)'
        ctx.stroke()
        ctx.lineWidth=4
        ctx.strokeStyle='rgba(255,255,232,.21)'
        ctx.stroke()
        if(isFront && label) {
          ctx.shadowColor='rgba(65,38,20,.45)'
          ctx.shadowBlur=3
          ctx.shadowOffsetY=1
          ctx.drawImage(label,-135,-101,270,186)
          ctx.shadowBlur=0
          ctx.shadowOffsetY=0
        } else if(isWide) {
          ctx.fillStyle='rgba(255,249,240,.40)'
          ctx.fillRect(-135,-101,270,186)
        }
        const l=(f.lightX*.22+.5)*446-223
        ctx.fillStyle=linear(l-192,l+192,[[0,'rgba(255,255,255,0)'],[.13,'rgba(255,255,255,.17)'],[.24,'rgba(255,255,255,0)'],[.72,'rgba(255,255,255,0)'],[.74,'rgba(255,255,255,.085)'],[1,'rgba(255,255,255,0)']])
        ctx.fillRect(-224,-242,448,742)
        if(!isWide) {
          ctx.fillStyle='rgba(38,53,58,.18)'
          ctx.fillRect(-224,-242,448,742)
        }
        ctx.restore()
        box(-223,-242,446,742,16)
        ctx.lineWidth=3
        ctx.strokeStyle='rgba(255,255,255,.68)'
        ctx.stroke()
        ctx.restore()
      }
      face(x0+(left>0 ? slim : 0),wide,c>0,true)
      face(x0+(left>0 ? 0 : wide),slim,false,false)
      if(f.shine>0) {
        ctx.save()
        box(x0,-242,wide+slim,742,18)
        ctx.clip()
        ctx.rotate(-.24)
        const glare=f.glint*1000
        ctx.globalAlpha=f.shine*.28
        ctx.fillStyle=linear(glare-85,glare+85,[[0,'rgba(255,255,255,0)'],[.49,'white'],[1,'rgba(255,255,255,0)']])
        ctx.fillRect(glare-85,-450,170,1040)
        ctx.restore()
      }
      function metal(w,y,h) {
        ctx.fillStyle=linear(-w,w,[[0,'#40342c'],[.22,'#f9ebcb'],[.48,'#938675'],[.83,'#e6dfc7'],[1,'#5d5044']])
        box(-w,y,2*w,h,4)
        ctx.fill()
      }
      metal(85,-251,11+6*tilt/.04)
      metal(64,-310,63)
      metal(21,-324,17)
      metal(41,-364,49)
      ctx.fillStyle='#181716'
      ctx.beginPath()
      ctx.arc(36*s,-337,8,0,TAU)
      ctx.fill()
      if(f.lift<.99) {
        ctx.save()
        ctx.translate(0,-f.lift*37)
        box(-111,-500,222,252*(1-f.lift),8)
        const lamp=.24+.067*f.lightX
        ctx.fillStyle=linear(-111,111,[[0,'#696960'],[.04,'#141315'],[lamp-.1,'#171618'],[lamp-.095,'#888682'],[lamp,'#eee9df'],[lamp+.106,'#171718'],[.50,'#080709'],[.87,'#121315'],[.894,'#919290'],[.912,'#242526'],[1,'#191a1b']])
        ctx.fill()
        ctx.strokeStyle='rgba(200,195,173,.72)'
        ctx.lineWidth=2
        ctx.stroke()
        ctx.restore()
      }
      if(f.mist>0 && f.mist<1.28) {
        drops=drops||particles()
        ctx.fillStyle='#fffbee'
        for(let i=0;i<drops.length;i+=4) {
          const age=f.mist-drops[i+3]*.28
          if(age<0 || age>1)continue
          const r=26+203*drops[i+1], t=1-Math.exp(-age*(.65+.62*drops[i+2])*4)
          ctx.globalAlpha=(1-age)*.65
          const d=.75+drops[i+2]*2.4
          ctx.fillRect(36*s+t*(285+Math.cos(drops[i])*r),
            -338-t*(106+Math.sin(drops[i])*r*.66)-age*58,d,d)
        }
      }
      ctx.restore()
    }
    return {frame,glass(img){glass=img},label(img){label=img},room(img){room=img},destroy(){}}
  }

  const material=new Image()
  const views=new WeakMap()
  function createFlacon(canvas,opts={}) {
    views.get(canvas)?.destroy()
    let gl, painter, backup
    const reduced=!!opts.reduced
    const events=[]
    const on=(node,name,fn,config)=>{
      node.addEventListener(name,fn,config)
      events.push(()=>node.removeEventListener(name,fn,config))
    }
    function useCanvas() {
      if(!gl) return createInk(canvas.getContext('2d'))
      // Leave the original interaction surface in place even after a context loss.
      backup=document.createElement('canvas')
      backup.setAttribute('aria-hidden','true')
      backup.style.cssText='position:absolute;pointer-events:none;'
      canvas.after(backup)
      canvas.style.visibility='visible'
      canvas.style.opacity='0'
      return createInk(backup.getContext('2d'))
    }
    function init() {
      try {
        gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,
          preserveDrawingBuffer:false,powerPreference:'low-power',depth:true,stencil:false})
        if(gl) return createOptics(gl)
      } catch(e) { console.warn('Flacon · Canvas',e) }
      return useCanvas()
    }
    painter=init()
    let done=false, inView=true, raf=0, timer=0, last=0
    let w=0, h=0, size=0, loaded=null, room=null, label=null
    let tint=[...tones[opts.id]||tones.rain], goalTint=tint
    let x=0,y=0, mouseX=0,mouseY=0, yaw=0,target=0, velocity=0, bob=0
    let revealTime=0, revealing=!reduced
    let t=0, z=1, zoomed=false, wet=0, ripple=0, note=-.105, focus=note
    let sprayAge=99, flashAge=reduced ? 99 : .03, drag=null, busy=1.25, held=false
    function measure() {
      w=canvas.clientWidth
      h=canvas.clientHeight
      if(!w || !h) return
      const dpr=Math.min(gl ? 2.25 : 2,Math.max(window.devicePixelRatio||1,1.45),
        Math.sqrt((gl ? 1450000 : 1050000)/(w*h)))
      const pw=Math.round(w*dpr), ph=Math.round(h*dpr)
      if(canvas.width!==pw || canvas.height!==ph) {
        canvas.width=pw
        canvas.height=ph
      }
      if(backup) {
        backup.width=pw
        backup.height=ph
        Object.assign(backup.style,{left:canvas.offsetLeft+'px',top:canvas.offsetTop+'px',
          width:w+'px',height:h+'px'})
      }
      const fit=Number(getComputedStyle(canvas).getPropertyValue('--fit')) || .65
      size=Math.min(ph*fit,pw*1.68)
    }
    function queue() {
      if(!raf&&!done&&inView&&!document.hidden) raf=requestAnimationFrame(draw)
    }
    function wake(sec=.8){
      if(done)return
      clearTimeout(timer)
      busy=Math.max(busy,sec)
      queue()
    }
    function draw(stamp) {
      raf=0
      if(done || !inView || document.hidden || !w || !h) return
      const dt=last ? Math.min((stamp-last)/1000,.07) : .016
      last=stamp
      busy=Math.max(0,busy-dt)
      if(!reduced) t+=dt
      flashAge+=dt
      sprayAge+=dt
      x+=(mouseX-x)*(1-Math.exp(-12*dt))
      y+=(mouseY-y)*(1-Math.exp(-12*dt))
      note+=(focus-note)*(1-Math.exp(-7*dt))
      z+=((zoomed?1.93:1)-z)*(reduced?1:1-Math.exp(-9*dt))
      if(!drag && !reduced) {
        target+=velocity*dt
        velocity*=Math.exp(-6.4*dt)
      }
      const before=yaw
      yaw+=(target-yaw)*(reduced?1:1-Math.exp(-(drag?33:12)*dt))
      wet+=(Math.max(-.018,Math.min(.018,(yaw-before)*.14))-wet)*dt*7
      ripple+=(wet-ripple)*dt*9
      bob+=((!drag && !reduced && !held && sprayAge>2.3 ? 1:0)-bob)*(1-Math.exp(-4*dt))
      if(revealing) {
        revealTime+=dt
        if(drag || held || sprayAge<3 || revealTime>1.2) revealing=false
      }
      const reveal=revealing ? (opts.inline ? 1.24 : .52)*Math.pow(1-revealTime/1.2,3) : 0
      const angle=yaw+bob*.079*Math.sin(t*.73+.5)+reveal
      const pitch=.04+.025*y+.008*bob*Math.sin(t*.62)
      for(let i=0;i<3;i++) tint[i]+=(goalTint[i]-tint[i])*(reduced?1:1-Math.exp(-9*dt))
      const lift=reduced?0:ease(sprayAge/.43)*(1-ease((sprayAge-1.82)/.49))
      const f=flashAge/(reduced?.37:1.13)
      const flash=1-ease((f-.78)/.22)
      const mist=reduced?-1:(sprayAge-.46)/1.15
      painter.frame({yaw:angle,pitch,sx:2*size*z/canvas.width,sy:2*size*z/canvas.height,
        height:size*z,lightX:x,lightY:y,note,now:t,wave:ripple+.002*Math.sin(t*1.4)*bob,
        glint:reduced?0:-.48+f*.98,shine:flash,lift,tint,mist})
      const changing=busy>0||drag||Math.abs(yaw-target)>.0005||Math.abs(velocity)>.01
      if(changing) queue()
      else if(!reduced) timer=setTimeout(queue,56)
    }
    function halt(){
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      raf=0
      last=0
    }
    function refresh(){
      measure()
      wake(.2)
    }
    function onGlass(){
      if(done)return
      painter.glass(material)
      wake()
    }
    function onRoom(){
      if(done)return
      painter.room(room)
      wake()
    }
    function setScent(data) {
      if(done)return
      if(room)room.removeEventListener('load',onRoom)
      room=data.image || null
      if(room && !room.complete) room.addEventListener('load',onRoom,{once:true})
      label=makePaper(data.time || ({rain:'04:17',coast:'06:32',sand:'19:08'})[data.id] || '04:17')
      goalTint=tones[data.id]||tones.rain
      painter.label(label)
      onRoom()
      flashAge=reduced?99:0
      sprayAge=99
      velocity=0
      target=Math.round(yaw/TAU)*TAU
      held=false
      wake(1.35)
    }
    function reset() {
      velocity=0
      target=Math.round(yaw/TAU)*TAU
      mouseX=mouseY=0
      held=false
      zoomed=false
      flashAge=reduced?99:.07
      sprayAge=99
      wake(1.25)
    }
    function turn(radians) {
      if(!Number.isFinite(radians))return
      target+=radians
      velocity=0
      held=true
      wake(1.15)
    }
    function spray(){
      velocity=0
      target=Math.round(yaw/TAU)*TAU
      held=false
      sprayAge=flashAge=0
      wake(reduced?.4:2.44)
    }
    function setNote(i) {
      focus=[.19,-.075,-.37][i]??-.105
      flashAge=0
      wake(1.15)
    }
    function zoom(on){
      zoomed=on===undefined ? !zoomed : !!on
      wake(1)
    }
    function point(e){
      const r=canvas.getBoundingClientRect()
      mouseX=sat((e.clientX-r.left)/r.width)*2-1
      mouseY=sat((e.clientY-r.top)/r.height)*2-1
      wake(.55)
    }
    function down(e) {
      if(e.button!==0 || drag || e.isPrimary===false)return
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:yaw,prevX:e.clientX,prevTime:e.timeStamp,moved:false}
      target=yaw
      velocity=0
      try{canvas.setPointerCapture(e.pointerId)}catch{}
      point(e)
    }
    function move(e) {
      if(drag && drag.id!==e.pointerId)return
      point(e)
      if(!drag)return
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y
      if(!drag.moved && Math.hypot(dx,dy)<5)return
      drag.moved=true
      held=true
      const unit=TAU/Math.max(205,Math.min(w*.86,h*.8,530))
      target=drag.base+dx*unit
      const elapsed=Math.max(8,e.timeStamp-drag.prevTime)
      velocity=velocity*.53+.47*(e.clientX-drag.prevX)*unit*1000/elapsed
      drag.prevX=e.clientX
      drag.prevTime=e.timeStamp
    }
    function up(e) {
      if(!drag||e.pointerId!==drag.id)return
      const click=!drag.moved && e.type==='pointerup'
      velocity=(!reduced && e.type==='pointerup' && e.timeStamp-drag.prevTime<75)
        ?Math.max(-6,Math.min(6,velocity)):0
      drag=null
      mouseX=mouseY=0
      if(click)spray()
      else wake(1.6)
    }
    on(canvas,'pointerdown',down)
    on(canvas,'pointermove',move)
    on(canvas,'pointerup',up)
    on(canvas,'pointercancel',up)
    on(canvas,'lostpointercapture',up)
    on(canvas,'pointerleave',()=>{if(!drag){mouseX=mouseY=0;wake()}})
    on(document,'visibilitychange',()=>document.hidden ? halt() : refresh())
    on(window,'resize',refresh,{passive:true})
    if(gl) {
      on(canvas,'webglcontextlost',e=>{e.preventDefault();halt()})
      on(canvas,'webglcontextrestored',()=>{
        if(backup||done)return
        painter=createOptics(gl)
        if(material.naturalWidth)onGlass()
        painter.label(label)
        onRoom()
        refresh()
      })
    }
    const viewport=typeof IntersectionObserver!=='undefined' && new IntersectionObserver(entries=>{
      inView=entries[0].isIntersecting
      if(inView)refresh()
      else halt()
    },{rootMargin:'70px'})
    const sizing=typeof ResizeObserver!=='undefined'&&new ResizeObserver(refresh)
    if(viewport)viewport.observe(canvas)
    if(sizing)sizing.observe(canvas)
    function destroy(){
      if(done)return
      done=true
      halt()
      if(viewport)viewport.disconnect()
      if(sizing)sizing.disconnect()
      if(room)room.removeEventListener('load',onRoom)
      events.forEach(cancel=>cancel())
      painter.destroy()
      if(backup){
        backup.remove()
        canvas.style.opacity=''
      }
      views.delete(canvas)
    }
    if(!material.src) material.src=GLASS
    if(material.naturalWidth) onGlass()
    else on(material,'load',onGlass,{once:true})
    setScent(opts)
    measure()
    const view={destroy,setScent,turn,reset,spray,setNote,zoom}
    views.set(canvas,view)
    return view
  }
  window.createFlacon=createFlacon
})()
