import{d as e,g as t,h as n,m as r,p as i,s as a,t as o,u as s}from"./three.module.Da9MmNp3.js";var c=2.38,l=1.5771,u=c/l,d=1.19,f=.73,p=.3,m=.12,h=.006,g=65.7,_=8.1,v=.28,y=Math.tan(g/2*Math.PI/180),b=(e,t,n)=>Math.min(Math.max(e,t),n),x=(e,t)=>(e%t+t)%t,S=(e,t)=>{let n=t/2;return x(e+n,t)-n},C=(e,t)=>{let n=b(e/Math.max(t,1),.2,5),r=.37+.4*b(1-(n-.62)/.58,0,1),i=b(n/1.6,.2,1.3)**.3,a=2.4*i,o=_-(a-v),s=2*y*o,l=r*n*s/c;return{scale:l,radius:5.6*i,depth:a,pitch:.52*l,frontFraction:r}},ee=(e,t,n,r,i=0)=>{let a=S(e-t,r),o=a*f,s=Math.sin(o)*n.radius,c=a*n.pitch,l=Math.cos(o)*n.depth-v,u=Math.atan2(n.depth*Math.sin(o),n.radius*Math.cos(o));return{x:s,y:c,z:l,rotX:a*-.01+i,rotY:u,visible:Math.cos(u)>.03}},te=e=>Math.min(Math.max(e,0),.05),ne=(e,t,n)=>e+(t-e)*(1-Math.exp(-13*n)),re=(e,t,n)=>{let r=Math.abs(e)>=Math.abs(t)?e:t;return b(n===1?r*33:r,-160,160)*.0016},ie=e=>Math.round(e),ae=(e,t)=>x(Math.round(e),t),oe=(e,t)=>{let n=Math.round(e);return n-x(n,t)},se=e=>b(e*-.05,-.15,.15),ce=e=>p+m*b(e/1.1,0,1),le=e=>`${e.name} — ${e.category}. ${e.description}`,ue=`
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
}`,de=`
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
}`,fe=e=>{let t=e.querySelector(`script[type="application/json"][data-coil-projects]`);if(!t||!t.textContent)return[];try{let e=JSON.parse(t.textContent);return Array.isArray(e)?e:[]}catch{return[]}},pe=e=>{try{return new URL(e,window.location.href).pathname}catch{return e}},w=d=>{if(d.dataset.coilInit)return null;d.dataset.coilInit=`true`;let f=d.querySelector(`[data-coil-canvas]`),m=d.querySelector(`[data-coil-hint]`),v=d.querySelector(`[data-coil-live]`),y=fe(d),b=y.length;if(!f||b===0)return null;let x=new URLSearchParams(window.location.search).has(`gallery`);m&&x&&(m.style.display=`none`);let S=window.matchMedia(`(prefers-reduced-motion: reduce)`),w=()=>{f.setAttribute(`hidden`,``),d.dispatchEvent(new CustomEvent(`coil:fallback`,{detail:{sources:y.map(e=>({...e,src:e.image}))}}))},T=(()=>{try{let e=new o({canvas:f,alpha:!0,antialias:!0,powerPreference:`high-performance`});if(e.getContext())return e;e.dispose()}catch{}return null})();if(!T)return w(),null;T.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),T.setClearColor(0,0);let E=new r,D=new s(g,1,.1,40);D.position.set(0,0,_);let O=new e(c,l,48,24),me=new t,k=y.map(e=>{let t={uMap:{value:null},uTexAspect:{value:u},uBend:{value:p},uTime:{value:0},uRipple:{value:h}},r=new n({vertexShader:ue,fragmentShader:de,uniforms:t,transparent:!0}),o=new a(O,r);return E.add(o),me.load(pe(e.image),e=>{e.colorSpace=i,e.anisotropy=Math.min(8,T.capabilities.getMaxAnisotropy());let n=e.image;n&&n.height&&(t.uTexAspect.value=n.width/n.height),t.uMap.value=e}),{mesh:o,uniforms:t}}),A=C(window.innerWidth,window.innerHeight),j=0,M=0,N=0,P=p,F=0,I=0,L=-1,R=0,z=0,B=!document.hidden,V=!0,H=null,he=e=>{let t=y[e];t&&(f.setAttribute(`aria-label`,`Portfolio reel. Current project: ${t.name}, ${t.category}. ${t.description}`),v&&(v.textContent=le(t)))},ge=e=>{x&&!S.matches&&(j+=e*.09),M=S.matches?j:ne(M,j,e);let t=e>0?(M-N)/e:0;N=M;let n=S.matches?p:ce(Math.abs(j-M));P+=(n-P)*(1-Math.exp(-10*e));let r=S.matches?0:se(t);F+=(r-F)*(1-Math.exp(-9*e)),I+=e;for(let e=0;e<b;e++){let t=k[e],n=ee(e,M,A,b,F);t.mesh.position.set(n.x,n.y,n.z),t.mesh.rotation.set(n.rotX,n.rotY,0),t.mesh.scale.setScalar(A.scale),t.mesh.visible=n.visible,t.uniforms.uTime.value=I,t.uniforms.uBend.value=P,t.uniforms.uRipple.value=S.matches?0:h}T.render(E,D);let i=ae(j,b);i!==L&&(L=i,he(i))},U=e=>{R=requestAnimationFrame(U);let t=te((e-z)/1e3);z=e,ge(t)},W=()=>B&&V&&H!==!1,G=()=>{d.dataset.coilState=W()?`running`:`paused`},K=()=>{!R&&W()&&(z=performance.now(),R=requestAnimationFrame(U),G())},q=()=>{R&&cancelAnimationFrame(R),R=0,G()},J=()=>{let e=f.clientWidth||window.innerWidth,t=f.clientHeight||window.innerHeight;T.setSize(e,t,!1),D.aspect=e/Math.max(t,1),D.updateProjectionMatrix(),A=C(window.innerWidth,window.innerHeight)},Y=new ResizeObserver(J);Y.observe(f);let X=()=>J();window.addEventListener(`resize`,X);let _e=new IntersectionObserver(e=>{V=e.some(e=>e.isIntersecting),W()?K():q()},{threshold:0,rootMargin:`-48px 0px -48px 0px`});_e.observe(d);let ve=()=>{B=!document.hidden,B?K():q()};document.addEventListener(`visibilitychange`,ve);let ye=e=>{if(e.origin!==window.location.origin)return;let t=e.data;if(!t||typeof t!=`object`)return;let n=t;if(n.type===`portfolio-reel:active`&&typeof n.active==`boolean`)H=n.active;else if(n.type===`still-active`)H=!0;else return;W()?K():q()};if(window.addEventListener(`message`,ye),window.parent!==window)try{window.parent.postMessage({type:`website-ready`,gallery:x},window.location.origin)}catch{}let be=e=>{e.preventDefault(),j+=re(e.deltaY,e.deltaX,e.deltaMode)};d.addEventListener(`wheel`,be,{passive:!1});let Z=!1,xe=0,Q=0,Se=0,Ce=e=>{try{f.releasePointerCapture(e.pointerId)}catch{}},we=e=>{e.isPrimary&&(Z=!0,xe=e.clientX,Q=e.clientY,Se=j,f.setPointerCapture(e.pointerId),d.dataset.coilGrabbing=`true`)},Te=e=>{if(!Z)return;let t=e.clientX-xe,n=e.clientY-Q;j=Se+(-t+n)*.0036},$=e=>{Z&&(Z=!1,Ce(e),delete d.dataset.coilGrabbing,j=ie(j))};f.addEventListener(`pointerdown`,we),f.addEventListener(`pointermove`,Te),f.addEventListener(`pointerup`,$),f.addEventListener(`pointercancel`,$);let Ee=e=>{let t=e.key;if(t===`ArrowRight`||t===`ArrowDown`||t===`PageDown`)j+=1;else if(t===`ArrowLeft`||t===`ArrowUp`||t===`PageUp`)--j;else if(t===`Home`)j=oe(j,b);else return;e.preventDefault()};return d.addEventListener(`keydown`,Ee),he(0),J(),K(),{destroy:()=>{q(),Y.disconnect(),_e.disconnect(),window.removeEventListener(`resize`,X),document.removeEventListener(`visibilitychange`,ve),window.removeEventListener(`message`,ye),d.removeEventListener(`wheel`,be),f.removeEventListener(`pointerdown`,we),f.removeEventListener(`pointermove`,Te),f.removeEventListener(`pointerup`,$),f.removeEventListener(`pointercancel`,$),d.removeEventListener(`keydown`,Ee),O.dispose();for(let e of k)e.mesh.material.dispose(),e.uniforms.uMap.value&&e.uniforms.uMap.value.dispose();T.dispose()}}},T=document.querySelector(`[data-coil]`);T&&w(T);