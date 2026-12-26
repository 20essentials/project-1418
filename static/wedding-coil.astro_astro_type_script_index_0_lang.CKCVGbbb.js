import{_ as e,g as t,m as n,p as r,t as i,u as a,v as o,y as s}from"./three.module.D9HRr9Gy.js";var c=2.38,l=1.5771,u=c/l,d=1.19,f=.95,p=.3,m=.12,ee=.006,h=65.7,te=8.1,g=.28,_=Math.tan(h/2*Math.PI/180),v=(e,t,n)=>Math.min(Math.max(e,t),n),y=(e,t)=>(e%t+t)%t,b=(e,t)=>{let n=t/2;return y(e+n,t)-n},x=(e,t)=>{let n=v(e/Math.max(t,1),.2,5),r=.37+.4*v(1-(n-.62)/.58,0,1),i=v(n/1.6,.2,1.3)**.3,a=2.4*i,o=te-(a-g),s=2*_*o,l=r*n*s/c;return{scale:l,radius:7.4*i,depth:a,pitch:.52*l,frontFraction:r}},ne=(e,t,n,r,i=0)=>{let a=b(e-t,r),o=a*f,s=Math.sin(o)*n.radius,c=a*n.pitch,l=Math.cos(o)*n.depth-g,u=Math.atan2(n.depth*Math.sin(o),n.radius*Math.cos(o));return{x:s,y:c,z:l,rotX:a*-.01+i,rotY:u,visible:Math.cos(u)>.03}},re=e=>Math.min(Math.max(e,0),.05),ie=(e,t,n)=>e+(t-e)*(1-Math.exp(-13*n)),ae=(e,t)=>y(Math.round(e),t),oe=e=>v(e*-.05,-.15,.15),se=e=>p+m*v(e/1.1,0,1),ce=e=>`${e.name} — ${e.category}. ${e.description}`,le=`
uniform float uBend;
uniform float uTime;
uniform float uRipple;
varying vec2 vUv;
varying float vShade;
void main() {
  vUv = uv;
  vec3 p = position;
  float angle = (p.x / ${d}) * uBend;
  float radius = ${d} / uBend;
  p.z += (cos(angle) - 1.0) * radius;
  p.x = sin(angle) * radius;
  p.y += sin(uTime * 0.7 + position.x * 3.1) * uRipple;
  vShade = 0.9 + 0.1 * cos(angle);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,ue=`
uniform sampler2D uMap;
uniform float uTexAspect;
varying vec2 vUv;
varying float vShade;
void main() {
  vec2 uv = vUv;
  if (uTexAspect > ${u.toFixed(6)}) {
    uv.x = (uv.x - 0.5) * (${u.toFixed(6)} / uTexAspect) + 0.5;
  } else {
    uv.y = (uv.y - 0.5) * (uTexAspect / ${u.toFixed(6)}) + 0.5;
  }
  vec2 q = abs(uv - 0.5) - vec2(0.5) + 0.04;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.04;
  float w = fwidth(d);
  float alpha = 1.0 - smoothstep(-w * 1.5, w * 1.5, d);
  if (alpha < 0.003) discard;
  vec4 tex = texture2D(uMap, uv);
  gl_FragColor = vec4(tex.rgb * vShade, alpha * tex.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,de=e=>{let t=e.querySelector(`script[type="application/json"][data-coil-projects]`);if(!t||!t.textContent)return[];try{let e=JSON.parse(t.textContent);return Array.isArray(e)?e:[]}catch{return[]}},fe=e=>{try{let t=new URL(e,window.location.href);return t.origin===window.location.origin?t.pathname:t.href}catch{return e}},S=d=>{if(d.dataset.coilInit)return null;d.dataset.coilInit=`true`;let f=d.querySelector(`[data-coil-canvas]`),m=d.querySelector(`[data-coil-live]`),g=d.closest(`[data-coil-wrap]`),_=de(d),y=_.length;if(!f||y===0)return null;let b=window.matchMedia(`(prefers-reduced-motion: reduce)`),S=()=>{f.setAttribute(`hidden`,``),d.dispatchEvent(new CustomEvent(`coil:fallback`,{detail:{sources:_.map(e=>({...e,src:e.image}))}}))},C=(()=>{try{let e=new i({canvas:f,alpha:!0,antialias:!0,powerPreference:`high-performance`});if(e.getContext())return e;e.dispose()}catch{return null}return null})();if(!C)return S(),null;C.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),C.setClearColor(0,0);let pe=new e,w=new r(h,1,.1,40);w.position.set(0,0,te);let T=new n(c,l,48,24),me=new s,E=_.map(e=>{let n={uMap:{value:null},uTexAspect:{value:u},uBend:{value:p},uTime:{value:0},uRipple:{value:ee}},r=new o({vertexShader:le,fragmentShader:ue,uniforms:n,transparent:!0}),i=new a(T,r);return pe.add(i),me.load(fe(e.image),e=>{e.colorSpace=t,e.anisotropy=Math.min(8,C.capabilities.getMaxAnisotropy());let r=e.image;r&&r.height&&(n.uTexAspect.value=r.width/r.height),n.uMap.value=e}),{mesh:i,uniforms:n}}),D=x(window.innerWidth,window.innerHeight),O=0,k=0,A=0,j=p,M=0,N=0,P=-1,F=0,I=0,L=!document.hidden,R=!0,z=e=>{let t=_[e];t&&(f.setAttribute(`aria-label`,`Reel del portfolio. Progetto corrente: ${t.name}, ${t.category}. ${t.description}`),m&&(m.textContent=ce(t)))},he=e=>{k=b.matches?O:ie(k,O,e);let t=e>0?(k-A)/e:0;A=k;let n=b.matches?p:se(Math.abs(O-k));j+=(n-j)*(1-Math.exp(-10*e));let r=b.matches?0:oe(t);M+=(r-M)*(1-Math.exp(-9*e)),N+=e;for(let e=0;e<y;e++){let t=E[e],n=ne(e,k,D,y,M);t.mesh.position.set(n.x,n.y,n.z),t.mesh.rotation.set(n.rotX,n.rotY,0),t.mesh.scale.setScalar(D.scale),t.mesh.visible=n.visible,t.uniforms.uTime.value=N,t.uniforms.uBend.value=j,t.uniforms.uRipple.value=b.matches?0:ee}C.render(pe,w);let i=ae(O,y);i!==P&&(P=i,z(i))},B=e=>{F=requestAnimationFrame(B);let t=re((e-I)/1e3);I=e,he(t)},V=()=>L&&R,H=()=>{d.dataset.coilState=V()?`running`:`paused`},U=()=>{!F&&V()&&(I=performance.now(),F=requestAnimationFrame(B),H())},W=()=>{F&&cancelAnimationFrame(F),F=0,H()},G=()=>{let e=f.clientWidth||window.innerWidth,t=f.clientHeight||window.innerHeight;C.setSize(e,t,!1),w.aspect=e/Math.max(t,1),w.updateProjectionMatrix(),D=x(e,t)},K=new ResizeObserver(G);K.observe(f);let q=()=>G();window.addEventListener(`resize`,q);let J=new IntersectionObserver(e=>{R=e.some(e=>e.isIntersecting),V()?U():W()},{threshold:0,rootMargin:`-48px 0px -48px 0px`});J.observe(d);let Y=()=>{L=!document.hidden,L?U():W()};document.addEventListener(`visibilitychange`,Y);let X=()=>{if(!g)return;let e=g.getBoundingClientRect(),t=e.height-window.innerHeight;t<=0||(O=v(-e.top/t,0,1)*(y-1))};window.addEventListener(`scroll`,X,{passive:!0});let Z=!1,ge=0,Q=0,_e=0,ve=e=>{try{f.releasePointerCapture(e.pointerId)}catch{}},ye=e=>{e.isPrimary&&(Z=!0,ge=e.clientX,Q=e.clientY,_e=O,f.setPointerCapture(e.pointerId),d.dataset.coilGrabbing=`true`)},be=e=>{if(!Z)return;let t=e.clientX-ge,n=e.clientY-Q;O=_e+(-t+n)*.0036},$=e=>{Z&&(Z=!1,ve(e),delete d.dataset.coilGrabbing)};return f.addEventListener(`pointerdown`,ye),f.addEventListener(`pointermove`,be),f.addEventListener(`pointerup`,$),f.addEventListener(`pointercancel`,$),X(),z(0),G(),U(),{destroy:()=>{W(),K.disconnect(),J.disconnect(),window.removeEventListener(`resize`,q),document.removeEventListener(`visibilitychange`,Y),window.removeEventListener(`scroll`,X),f.removeEventListener(`pointerdown`,ye),f.removeEventListener(`pointermove`,be),f.removeEventListener(`pointerup`,$),f.removeEventListener(`pointercancel`,$),T.dispose();for(let e of E)e.mesh.material.dispose(),e.uniforms.uMap.value&&e.uniforms.uMap.value.dispose();C.dispose()}}},C=document.querySelector(`[data-coil]`);C&&S(C);