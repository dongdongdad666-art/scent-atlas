/* Forest clearing: progressive mist opening and rainwater rings, no moving image frame. */
window.createBottleReveal=function(stage){
  const scene=stage.querySelector('.clearing-scene');
  const canvas=stage.querySelector('.reveal-canvas');
  const empty={setProgress(){},destroy(){}};
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,powerPreference:'low-power'});
  if(!gl||!window.gsap)return empty;
  const vertex='attribute vec2 position; varying vec2 uv; void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}';
  const fragment=`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 uv;
    uniform vec2 resolution, pointer, base;
    uniform float progress, time, touch, ripple;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    float field(vec2 p){return noise(p)*.6+noise(p*2.03+7.)*.28+noise(p*4.01)*.12;}
    void main(){
      vec2 aspect=vec2(resolution.x/resolution.y,1.);
      vec2 flow=uv*vec2(3.1,4.2)+vec2(time*.024,time*-.009);
      float cloud=field(flow+field(flow*.7));
      float opening=smoothstep(.08,.9,progress);
      float low=exp(-pow((uv.y-.30)/.18,2.));
      float density=(.3+cloud*.62)*(1.-opening)*.88+(cloud*.09+low*.08)*opening;
      float distance=length((uv-pointer)*aspect);
      float clearing=exp(-distance*distance/0.034)*touch*opening;
      density*=1.-clearing*.9;
      vec3 color=mix(vec3(.18,.29,.24),vec3(.66,.73,.65),cloud);
      // A perspective-flattened ring starts at the actual bottle contact point.
      vec2 water=(uv-base)*aspect;water.y*=5.5;
      float age=clamp(ripple,0.,3.);
      float ring=exp(-abs(length(water)-(.025+age*.12))*260.);
      float ring2=exp(-abs(length(water)-max(.001,age*.12-.035))*300.);
      float light=(ring+ring2*.4)*max(0.,1.-age/3.)*step(0.,ripple)*opening*.25;
      gl_FragColor=vec4(mix(color,vec3(.83,.87,.72),light*2.),clamp(density+light,0.,.95));
    }`;
  const shaders=[];let program,buffer;
  function disposeGL(){shaders.forEach(s=>gl.deleteShader(s));if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program)}
  function compile(type,source){const shader=gl.createShader(type);shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader}
  try{
    program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  }catch(e){disposeGL();console.warn('Forest mist uses static fallback:',e.message);return empty}
  const u={};for(const key of ['resolution','pointer','base','progress','time','touch','ripple'])u[key]=gl.getUniformLocation(program,key);
  let active=false,lost=false,disposed=false,p=0,clock=0,rippleAt=-10;
  let px=.38,py=.5,tx=px,ty=py,focus=0,targetFocus=0;
  function resize(){
    const rect=scene.getBoundingClientRect();
    const ratio=Math.min(devicePixelRatio||1,1.25,1200/Math.max(rect.width,rect.height));
    canvas.width=Math.max(1,Math.round(rect.width*ratio));canvas.height=Math.max(1,Math.round(rect.height*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(u.resolution,canvas.width,canvas.height);
    const img=scene.querySelector('.bottle-image img'),b=img.getBoundingClientRect();
    const imageWidth=img.naturalWidth||1024,imageHeight=img.naturalHeight||1536;
    const height=Math.min(b.width/imageWidth,b.height/imageHeight)*imageHeight;
    const baseX=(b.left-rect.left+b.width*.5)/rect.width;
    const baseY=1.-(b.top-rect.top+(b.height-height)*.5+height*.963)/rect.height;
    gl.uniform2f(u.base,baseX,baseY);
  }
  const image=scene.querySelector('.bottle-image img');image.addEventListener('load',resize);
  const ro=new ResizeObserver(resize);ro.observe(scene);
  const io=new IntersectionObserver(entries=>active=entries[0].isIntersecting,{rootMargin:'80px'});io.observe(scene);
  function move(event){if(event.pointerType==='touch')return;const b=scene.getBoundingClientRect();tx=(event.clientX-b.left)/b.width;ty=1.-(event.clientY-b.top)/b.height;targetFocus=1}
  function leave(){targetFocus=0}
  function rain(event){if(event.target.closest('button,a')||p<.55)return;rippleAt=clock}
  function contextLost(event){event.preventDefault();lost=true;stage.classList.remove('clearing-ready')}
  scene.addEventListener('pointermove',move,{passive:true});scene.addEventListener('pointerleave',leave);scene.addEventListener('pointerdown',rain);
  canvas.addEventListener('webglcontextlost',contextLost);
  function render(_time,delta){
    if(disposed||lost||!active||document.hidden)return;
    const dt=Math.min(delta/1000,.05),blend=1.-Math.exp(-dt*6);clock+=dt;
    px+=(tx-px)*blend;py+=(ty-py)*blend;focus+=(targetFocus-focus)*blend;
    gl.uniform1f(u.progress,p);gl.uniform1f(u.time,clock);gl.uniform1f(u.touch,focus);
    gl.uniform1f(u.ripple,clock-rippleAt);gl.uniform2f(u.pointer,px,py);gl.drawArrays(gl.TRIANGLES,0,6);
  }
  resize();stage.classList.add('clearing-ready');gsap.ticker.add(render);
  return {
    setProgress(value){const next=Math.max(0,Math.min(1,value));if(p<.72&&next>=.72)rippleAt=clock;p=next},
    destroy(){disposed=true;gsap.ticker.remove(render);ro.disconnect();io.disconnect();image.removeEventListener('load',resize);scene.removeEventListener('pointermove',move);scene.removeEventListener('pointerleave',leave);scene.removeEventListener('pointerdown',rain);canvas.removeEventListener('webglcontextlost',contextLost);stage.classList.remove('clearing-ready');disposeGL()}
  };
};
