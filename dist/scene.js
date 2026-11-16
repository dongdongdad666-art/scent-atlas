/* One full-screen GPU pass. Photography stays as an accessible DOM fallback. */
window.createScentScene = function(stage, reduced) {
  const canvas=stage.querySelector('canvas');
  const fallback={setProgress(){},destroy(){}};
  if(reduced || !window.gsap) return fallback;
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
  if(!gl) return fallback;
  const vertex=`attribute vec2 a_position; varying vec2 v_uv; void main(){v_uv=a_position*.5+.5;gl_Position=vec4(a_position,0.,1.);}`;
  const fragment=`
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  varying vec2 v_uv;
  uniform sampler2D u_forest; uniform sampler2D u_moss; uniform sampler2D u_cedar;
  uniform vec2 u_resolution; uniform vec2 u_pointer;
  uniform float u_time; uniform float u_progress; uniform float u_energy;
  float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  float fbm(vec2 p){float n=0.;n+=noise(p)*.56;p=p*2.03+7.;n+=noise(p)*.27;p=p*2.02+3.;n+=noise(p)*.13;return n;}
  vec2 cover(vec2 uv){float aspect=u_resolution.x/u_resolution.y;vec2 ratio=vec2(min(aspect/1.5,1.),min(1.5/aspect,1.));return (uv-.5)*ratio+.5;}
  void main(){
    vec2 uv=v_uv;float t=u_time;
    float transition1=smoothstep(.26,.40,u_progress),transition2=smoothstep(.62,.76,u_progress);
    float disturbance=sin(transition1*3.14159)+sin(transition2*3.14159);
    vec2 pointer=vec2(u_pointer.x,1.-u_pointer.y);
    vec2 delta=(uv-pointer)*vec2(u_resolution.x/u_resolution.y,1.);
    float breath=exp(-dot(delta,delta)*7.5)*(0.35+u_energy*.65);
    float field=fbm(uv*3.+vec2(t*.028,t*.011));
    vec2 drift=(pointer-.5)*.027;
    vec2 refract=vec2(field-.5,noise(uv*4.+t*.035)-.5)*(.025+disturbance*.13);
    vec2 coord=cover((uv-.5)/(1.05+u_progress*.08)+.5+drift+refract);
    float dissolve1=smoothstep(field-.18,field+.18,transition1*1.4-.2);
    float dissolve2=smoothstep(field-.18,field+.18,transition2*1.4-.2);
    vec3 forest=texture2D(u_forest,coord).rgb;
    vec3 moss=texture2D(u_moss,coord+vec2(.013*sin(t*.06),0.)).rgb;
    vec3 cedar=texture2D(u_cedar,coord).rgb;
    vec3 color=mix(mix(forest,moss,dissolve1),cedar,dissolve2);
    // Drifting atmospheric layers open around the visitor's pointer.
    float fog=fbm(uv*vec2(3.2,2.1)+vec2(t*.032,-t*.017));
    fog=smoothstep(.27,.77,fog)*(.38+disturbance*.32)*(1.-breath)*(1.-u_energy*.35);
    vec3 fogColor=mix(vec3(.57,.66,.63),vec3(.66,.48,.25),transition2);
    color=mix(color,fogColor,fog);
    color+=breath*vec3(.12,.14,.085);
    // Fine rain in the opening note, suspended spores in the heart, amber dust in the base.
    vec2 rainUV=uv*vec2(95.,23.)+vec2(t*.35,t*3.);
    vec2 cell=floor(rainUV),f=fract(rainUV);
    float rain=pow(max(0.,1.-abs(f.x-.5)*35.),3.)*pow(1.-f.y,7.)*step(.90,hash(cell));
    color+=rain*.20*(1.-transition1);
    vec2 dustUV=uv*vec2(19.,11.)+vec2(sin(t*.12)*.28,t*.07);vec2 dustCell=floor(dustUV);vec2 dustPoint=fract(dustUV)-vec2(hash(dustCell),hash(dustCell+4.));
    float dust=exp(-dot(dustPoint,dustPoint)*190.)*step(.82,hash(dustCell+8.));
    color+=dust*mix(vec3(.27,.38,.22),vec3(.85,.57,.22),transition2)*transition1;
    float shaft=pow(max(0.,sin((uv.x+uv.y*.40+u_pointer.x*.12)*15.+.6)),22.)*smoothstep(.0,1.,uv.y);
    color+=shaft*.10*transition2*(.7+u_energy);
    float vignette=1.-smoothstep(.2,.95,length((uv-.5)*vec2(.8,1.)))*.23;
    color*=vignette;
    gl_FragColor=vec4(color,1.);
  }`;
  const shaders=[],textures=[];let program,buffer;
  function shader(type,source){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
  let active=false,ready=false,disposed=false,lost=false;
  try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Shader link failed');gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(program,'a_position');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);}catch(error){console.warn('Scent scene uses photographic fallback.',error.message);shaders.forEach(s=>gl.deleteShader(s));if(program)gl.deleteProgram(program);return fallback;}
  const uniforms={};for(const n of ['resolution','pointer','time','progress','energy'])uniforms[n]=gl.getUniformLocation(program,'u_'+n);
  const state={x:.63,y:.45,targetX:.63,targetY:.45,energy:0,targetEnergy:0,progress:0,time:0};
  const control=stage.querySelector('.mist-control');let opened=false;
  const move=e=>{const bounds=stage.getBoundingClientRect();state.targetX=Math.max(0,Math.min(1,(e.clientX-bounds.left)/bounds.width));state.targetY=Math.max(0,Math.min(1,(e.clientY-bounds.top)/bounds.height));};
  const leave=()=>{state.targetX=.63;state.targetY=.45;state.targetEnergy=opened?1:0};
  const press=e=>{if(e.pointerType==='mouse')state.targetEnergy=1};
  const release=()=>{state.targetEnergy=opened?1:0};
  const toggle=()=>{opened=!opened;state.targetEnergy=opened?1:0;control.setAttribute('aria-pressed',String(opened));control.querySelector('span').textContent=opened?'让雾回来':'拨开薄雾'};
  stage.addEventListener('pointermove',move,{passive:true});stage.addEventListener('pointerleave',leave);stage.addEventListener('pointerdown',press,{passive:true});window.addEventListener('pointerup',release);control.addEventListener('click',toggle);
  const resize=()=>{const r=stage.getBoundingClientRect();const maxWidth=matchMedia('(max-width:800px)').matches?900:1600;const dpr=Math.min(devicePixelRatio||1,1.25,maxWidth/r.width);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(uniforms.resolution,canvas.width,canvas.height)};
  const observer=new IntersectionObserver(entries=>{active=entries[0].isIntersecting},{rootMargin:'100px'});observer.observe(stage);
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage);
  const onLost=()=>{lost=true;canvas.classList.remove('ready')};canvas.addEventListener('webglcontextlost',onLost);
  const render=(_time,delta)=>{if(disposed||!ready||!active||document.hidden||lost)return;const dt=Math.min(delta/1000,.05);state.time+=dt;const blend=1-Math.exp(-dt*7);state.x+=(state.targetX-state.x)*blend;state.y+=(state.targetY-state.y)*blend;state.energy+=(state.targetEnergy-state.energy)*blend;gl.uniform2f(uniforms.pointer,state.x,state.y);gl.uniform1f(uniforms.time,state.time);gl.uniform1f(uniforms.progress,state.progress);gl.uniform1f(uniforms.energy,state.energy);gl.drawArrays(gl.TRIANGLES,0,6)};
  gsap.ticker.add(render);
  Promise.all(['forest','moss','cedar'].map((name,i)=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{if(disposed)return resolve();const texture=gl.createTexture();textures.push(texture);gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.uniform1i(gl.getUniformLocation(program,'u_'+name),i);resolve()};image.onerror=reject;image.src='assets/'+name+'.webp'}))).then(()=>{if(disposed)return;ready=true;resize();canvas.classList.add('ready')}).catch(()=>{canvas.classList.remove('ready')});
  return {setProgress(value){state.progress=value},destroy(){disposed=true;gsap.ticker.remove(render);observer.disconnect();resizeObserver.disconnect();stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerleave',leave);stage.removeEventListener('pointerdown',press);window.removeEventListener('pointerup',release);control.removeEventListener('click',toggle);canvas.removeEventListener('webglcontextlost',onLost);canvas.classList.remove('ready');control.setAttribute('aria-pressed','false');control.querySelector('span').textContent='拨开薄雾';textures.forEach(t=>gl.deleteTexture(t));shaders.forEach(s=>gl.deleteShader(s));gl.deleteBuffer(buffer);gl.deleteProgram(program)}};
};
