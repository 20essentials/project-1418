import{d as e,g as t,h as n,m as r,p as i,s as a,t as o,u as s}from"./three.module.Da9MmNp3.js";var c=2.38,l=1.5771,u=c/l,d=1.19,f=.95,p=.3,m=.12,ee=.006,h=65.7,g=8.1,_=.28,v=Math.tan(h/2*Math.PI/180),y=(e,t,n)=>Math.min(Math.max(e,t),n),b=(e,t)=>(e%t+t)%t,x=(e,t)=>{let n=t/2;return b(e+n,t)-n},S=(e,t)=>{let n=y(e/Math.max(t,1),.2,5),r=.37+.4*y(1-(n-.62)/.58,0,1),i=y(n/1.6,.2,1.3)**.3,a=2.4*i,o=g-(a-_),s=2*v*o,l=r*n*s/c;return{scale:l,radius:7.4*i,depth:a,pitch:.52*l,frontFraction:r}},te=(e,t,n,r,i=0)=>{let a=x(e-t,r),o=a*f,s=Math.sin(o)*n.radius,c=a*n.pitch,l=Math.cos(o)*n.depth-_,u=Math.atan2(n.depth*Math.sin(o),n.radius*Math.cos(o));return{x:s,y:c,z:l,rotX:a*-.01+i,rotY:u,visible:Math.cos(u)>.03}},ne=e=>Math.min(Math.max(e,0),.05),re=(e,t,n)=>e+(t-e)*(1-Math.exp(-13*n)),ie=(e,t)=>b(Math.round(e),t),ae=e=>y(e*-.05,-.15,.15),oe=e=>p+m*y(e/1.1,0,1),se=e=>`${e.name} — ${e.category}. ${e.description}`,ce=`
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
}`,le=`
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
}`,ue=e=>{let t=e.querySelector(`script[type="application/json"][data-coil-projects]`);if(!t||!t.textContent)return[];try{let e=JSON.parse(t.textContent);return Array.isArray(e)?e:[]}catch{return[]}},de=e=>{try{let t=new URL(e,window.location.href);return t.origin===window.location.origin?t.pathname:t.href}catch{return e}},C=d=>{if(d.dataset.coilInit)return null;d.dataset.coilInit=`true`;let f=d.querySelector(`[data-coil-canvas]`),m=d.querySelector(`[data-coil-live]`),_=d.closest(`[data-coil-wrap]`),v=ue(d),b=v.length;if(!f||b===0)return null;let x=window.matchMedia(`(prefers-reduced-motion: reduce)`),C=()=>{f.setAttribute(`hidden`,``),d.dispatchEvent(new CustomEvent(`coil:fallback`,{detail:{sources:v.map(e=>({...e,src:e.image}))}}))},w=(()=>{try{let e=new o({canvas:f,alpha:!0,antialias:!0,powerPreference:`high-performance`});if(e.getContext())return e;e.dispose()}catch{return null}return null})();if(!w)return C(),null;w.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),w.setClearColor(0,0);let T=new r,E=new s(h,1,.1,40);E.position.set(0,0,g);let D=new e(c,l,48,24),fe=new t,O=v.map(e=>{let t={uMap:{value:null},uTexAspect:{value:u},uBend:{value:p},uTime:{value:0},uRipple:{value:ee}},r=new n({vertexShader:ce,fragmentShader:le,uniforms:t,transparent:!0}),o=new a(D,r);return T.add(o),fe.load(de(e.image),e=>{e.colorSpace=i,e.anisotropy=Math.min(8,w.capabilities.getMaxAnisotropy());let n=e.image;n&&n.height&&(t.uTexAspect.value=n.width/n.height),t.uMap.value=e}),{mesh:o,uniforms:t}}),k=S(window.innerWidth,window.innerHeight),A=0,j=0,M=0,N=p,P=0,F=0,I=-1,L=0,R=0,z=!document.hidden,B=!0,pe=e=>{let t=v[e];t&&(f.setAttribute(`aria-label`,`Reel del portfolio. Progetto corrente: ${t.name}, ${t.category}. ${t.description}`),m&&(m.textContent=se(t)))},me=e=>{j=x.matches?A:re(j,A,e);let t=e>0?(j-M)/e:0;M=j;let n=x.matches?p:oe(Math.abs(A-j));N+=(n-N)*(1-Math.exp(-10*e));let r=x.matches?0:ae(t);P+=(r-P)*(1-Math.exp(-9*e)),F+=e;for(let e=0;e<b;e++){let t=O[e],n=te(e,j,k,b,P);t.mesh.position.set(n.x,n.y,n.z),t.mesh.rotation.set(n.rotX,n.rotY,0),t.mesh.scale.setScalar(k.scale),t.mesh.visible=n.visible,t.uniforms.uTime.value=F,t.uniforms.uBend.value=N,t.uniforms.uRipple.value=x.matches?0:ee}w.render(T,E);let i=ie(A,b);i!==I&&(I=i,pe(i))},V=e=>{L=requestAnimationFrame(V);let t=ne((e-R)/1e3);R=e,me(t)},H=()=>z&&B,U=()=>{d.dataset.coilState=H()?`running`:`paused`},W=()=>{!L&&H()&&(R=performance.now(),L=requestAnimationFrame(V),U())},G=()=>{L&&cancelAnimationFrame(L),L=0,U()},K=()=>{let e=f.clientWidth||window.innerWidth,t=f.clientHeight||window.innerHeight;w.setSize(e,t,!1),E.aspect=e/Math.max(t,1),E.updateProjectionMatrix(),k=S(e,t)},q=new ResizeObserver(K);q.observe(f);let J=()=>K();window.addEventListener(`resize`,J);let Y=new IntersectionObserver(e=>{B=e.some(e=>e.isIntersecting),H()?W():G()},{threshold:0,rootMargin:`-48px 0px -48px 0px`});Y.observe(d);let X=()=>{z=!document.hidden,z?W():G()};document.addEventListener(`visibilitychange`,X);let Z=()=>{if(!_)return;let e=_.getBoundingClientRect(),t=e.height-window.innerHeight;t<=0||(A=y(-e.top/t,0,1)*(b-1))};window.addEventListener(`scroll`,Z,{passive:!0});let Q=!1,he=0,ge=0,_e=0,ve=e=>{try{f.releasePointerCapture(e.pointerId)}catch{}},ye=e=>{e.isPrimary&&(Q=!0,he=e.clientX,ge=e.clientY,_e=A,f.setPointerCapture(e.pointerId),d.dataset.coilGrabbing=`true`)},be=e=>{if(!Q)return;let t=e.clientX-he,n=e.clientY-ge;A=_e+(-t+n)*.0036},$=e=>{Q&&(Q=!1,ve(e),delete d.dataset.coilGrabbing)};return f.addEventListener(`pointerdown`,ye),f.addEventListener(`pointermove`,be),f.addEventListener(`pointerup`,$),f.addEventListener(`pointercancel`,$),Z(),pe(0),K(),W(),{destroy:()=>{G(),q.disconnect(),Y.disconnect(),window.removeEventListener(`resize`,J),document.removeEventListener(`visibilitychange`,X),window.removeEventListener(`scroll`,Z),f.removeEventListener(`pointerdown`,ye),f.removeEventListener(`pointermove`,be),f.removeEventListener(`pointerup`,$),f.removeEventListener(`pointercancel`,$),D.dispose();for(let e of O)e.mesh.material.dispose(),e.uniforms.uMap.value&&e.uniforms.uMap.value.dispose();w.dispose()}}},w=document.querySelector(`[data-coil]`);w&&C(w);