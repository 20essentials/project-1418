var e=(e,t,n)=>Math.min(Math.max(e,t),n),t=t=>e(t/100,.08,.8),n=(e,t,n)=>e*Math.min(t,n),r=(t,n,r,i,a)=>({x:e(t.x+n,0,i),y:e(t.y+r,0,a)}),i=(e,t,n)=>{let r=e.createShader(t);return r?(e.shaderSource(r,n),e.compileShader(r),e.getShaderParameter(r,e.COMPILE_STATUS)?r:(e.deleteShader(r),null)):null},a=e=>e instanceof HTMLElement&&!!e.closest(`a, button, input, label, [data-tidal-controls]`),o=e=>{let o=e.querySelector(`[data-tidal-canvas]`),s=e.querySelector(`[data-tidal-after]`),c=e.querySelector(`[data-tidal-diameter]`),l=e.querySelector(`[data-tidal-lock]`),u=e.dataset.tidalSrc;if(!o||!u)return null;let d=window.matchMedia(`(prefers-reduced-motion: reduce)`),f=d.matches,p=0,m=0,h=0,g=0,_=!1,v={x:0,y:0},y={x:0,y:0},b={x:0,y:0},x=.3,S=0,C=!1,w=!1,T=0,E=performance.now(),D=0,O=!1,k=!1,A=null,j=null,M=null,N=null,P=!1,F=1,I=1,L={},R=()=>Math.min(window.devicePixelRatio||1,2),z=()=>{A=null,P=!1,e.dataset.mode=`css`},ee=()=>{let e=null;try{e=o.getContext(`webgl`,{alpha:!0,depth:!1,stencil:!1,antialias:!1,premultipliedAlpha:!0})}catch{e=null}if(!e)return!1;let t=i(e,e.VERTEX_SHADER,`
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`),n=i(e,e.FRAGMENT_SHADER,`
precision highp float;

uniform sampler2D uTex;
uniform vec2 uCanvas;
uniform vec2 uImage;
uniform vec2 uLens;
uniform float uRadius;
uniform float uTime;
uniform vec2 uVel;
uniform float uMotion;

vec2 coverUv(vec2 p) {
  float s = max(uCanvas.x / uImage.x, uCanvas.y / uImage.y);
  vec2 scaled = uImage * s;
  vec2 off = (uCanvas - scaled) * 0.5;
  vec2 ip = (p - off) / s;
  return vec2(ip.x / uImage.x, 1.0 - ip.y / uImage.y);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y);

  vec3 sampled = texture2D(uTex, coverUv(p)).rgb;
  float luma = dot(sampled, vec3(0.299, 0.587, 0.114));
  vec3 before = vec3(luma);

  vec2 d = p - uLens;
  float dist = length(d);
  float ang = atan(d.y, d.x);

  float speed = length(uVel) * uMotion;
  float wob = uMotion * (
    0.05 * sin(3.0 * ang + uTime * 0.8) +
    0.035 * sin(5.0 * ang - uTime * 1.15) +
    0.02 * sin(8.0 * ang + uTime * 0.5)
  );
  float stretch = min(speed / max(uRadius, 1.0), 0.12);
  float velAng = atan(uVel.y, uVel.x);
  float r = uRadius * (1.0 + wob + stretch * cos(2.0 * (ang - velAng)));

  float tu = dist / max(r, 1.0);
  float t = clamp(tu, 0.0, 1.0);
  float inside = 1.0 - smoothstep(r - 1.5, r + 1.5, dist);

  vec3 col = before;
  if (inside > 0.0) {
    float pinch = 0.12 * t * t * t;
    vec2 sp = uLens + d * (1.0 - pinch);

    float rimT = smoothstep(0.45, 1.0, t);
    float split = (1.5 + uRadius * 0.015) * rimT;
    vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
    vec3 after;
    after.r = texture2D(uTex, coverUv(sp - dir * split)).r;
    after.g = texture2D(uTex, coverUv(sp)).g;
    after.b = texture2D(uTex, coverUv(sp + dir * split)).b;

    col = mix(before, after, inside);

    float rimBand = smoothstep(0.62, 0.9, t) * (1.0 - smoothstep(0.92, 1.0, t));
    float streak = pow(max(0.0, sin(ang * 3.0 - uTime * 1.2 + 0.6)), 6.0)
      + 0.6 * pow(max(0.0, sin(ang * 2.0 + uTime * 0.85 + 2.4)), 10.0);
    col += vec3(1.0) * rimBand * streak * 0.35 * uMotion;

    float line = smoothstep(0.985, 1.0, tu)
      * (1.0 - smoothstep(1.0, 1.0 + 2.0 / max(r, 1.0), tu));
    col += vec3(0.85) * line * 0.3;
  }

  gl_FragColor = vec4(col, 1.0);
}
`),r=e.createProgram();if(!t||!n||!r||(e.attachShader(r,t),e.attachShader(r,n),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS)))return!1;e.useProgram(r);let a=e.createBuffer();if(!a)return!1;e.bindBuffer(e.ARRAY_BUFFER,a),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let s=e.getAttribLocation(r,`aPos`);e.enableVertexAttribArray(s),e.vertexAttribPointer(s,2,e.FLOAT,!1,0,0);let c=e.createTexture();if(!c)return!1;e.bindTexture(e.TEXTURE_2D,c),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.uniform1i(e.getUniformLocation(r,`uTex`),0),A=e,j=r,M=a,N=c;for(let t of[`uCanvas`,`uImage`,`uLens`,`uRadius`,`uTime`,`uVel`,`uMotion`])L[t]=e.getUniformLocation(r,t);return!0},te=()=>{if(!A)return;let e=R();o.width=Math.max(Math.round(p*e),1),o.height=Math.max(Math.round(m*e),1)},B=()=>{let t=e.getBoundingClientRect();p=Math.max(t.width,1),m=Math.max(t.height,1),h=t.left,g=t.top,_||(_=!0,v.x=p/2,v.y=m/2,y.x=v.x,y.y=v.y,S=n(x,p,m)),te()},ne=()=>{if(!A||!N)return!1;let t=new Image;return t.crossOrigin=`anonymous`,t.decoding=`async`,t.onload=()=>{A&&N&&!k&&(F=t.naturalWidth||1,I=t.naturalHeight||1,A.bindTexture(A.TEXTURE_2D,N),A.texImage2D(A.TEXTURE_2D,0,A.RGBA,A.RGBA,A.UNSIGNED_BYTE,t),P=!0,e.dataset.mode=`webgl`)},t.onerror=()=>{k||z()},t.src=u,!0},re=()=>{if(!A||!j||!P)return;let e=R();A.viewport(0,0,o.width,o.height),A.useProgram(j),A.uniform2f(L.uCanvas,o.width,o.height),A.uniform2f(L.uImage,F,I),A.uniform2f(L.uLens,y.x*e,y.y*e),A.uniform1f(L.uRadius,Math.max(S,1)*e),A.uniform1f(L.uTime,T),A.uniform2f(L.uVel,b.x*e,b.y*e),A.uniform1f(L.uMotion,+!f),A.drawArrays(A.TRIANGLES,0,3)},V=()=>{s&&(s.style.clipPath=`circle(${Math.max(S,1).toFixed(1)}px at ${y.x.toFixed(1)}px ${y.y.toFixed(1)}px)`)},H=e=>{let t=Math.min(Math.max((e-E)/1e3,0),.05);E=e;let r=f?1:1-Math.exp(-t*7),i=y.x,a=y.y;y.x+=(v.x-y.x)*r,y.y+=(v.y-y.y)*r;let o=t>0?(y.x-i)/t:0,s=t>0?(y.y-a)/t:0,c=f?0:.2;b.x+=(o-b.x)*c,b.y+=(s-b.y)*c;let l=n(x,p,m);S+=(l-S)*(f?1:1-Math.exp(-t*8)),f||(T+=t),A&&P?re():V(),D=requestAnimationFrame(H)},U=()=>{O||k||(O=!0,E=performance.now(),D=requestAnimationFrame(H))},W=()=>{O&&(O=!1,cancelAnimationFrame(D))},G=e=>({x:e.clientX-h,y:e.clientY-g}),K=t=>{if(!a(t.target)){w=!0;try{e.setPointerCapture(t.pointerId)}catch{}if(!C){let e=G(t);v.x=e.x,v.y=e.y}}},q=e=>{if(C||e.pointerType!==`mouse`&&!w)return;let t=G(e);v.x=t.x,v.y=t.y},J=t=>{w=!1;try{e.releasePointerCapture(t.pointerId)}catch{}},Y=e=>{let t=e.shiftKey?120:48,n=0,i=0;switch(e.key){case`ArrowLeft`:n=-t;break;case`ArrowRight`:n=t;break;case`ArrowUp`:i=-t;break;case`ArrowDown`:i=t;break;default:return}let a=r(y,n,i,p,m);v.x=a.x,v.y=a.y,e.preventDefault()},X=()=>{C=!C,l?.setAttribute(`aria-pressed`,String(C))},Z=()=>{if(!c)return;let e=Number(c.value);Number.isFinite(e)&&(x=t(e))},Q=()=>{f=d.matches},$=e=>{e.preventDefault(),z()},ie=()=>{document.hidden?W():U()};e.addEventListener(`pointerdown`,K),e.addEventListener(`pointermove`,q),e.addEventListener(`pointerup`,J),e.addEventListener(`pointercancel`,J),e.addEventListener(`keydown`,Y),l?.addEventListener(`click`,X),c?.addEventListener(`input`,Z),d.addEventListener?.(`change`,Q),o.addEventListener(`webglcontextlost`,$),document.addEventListener(`visibilitychange`,ie);let ae=new ResizeObserver(B);return ae.observe(e),B(),ee()?ne():z(),V(),U(),{destroy:()=>{k||(k=!0,W(),ae.disconnect(),e.removeEventListener(`pointerdown`,K),e.removeEventListener(`pointermove`,q),e.removeEventListener(`pointerup`,J),e.removeEventListener(`pointercancel`,J),e.removeEventListener(`keydown`,Y),l?.removeEventListener(`click`,X),c?.removeEventListener(`input`,Z),d.removeEventListener?.(`change`,Q),o.removeEventListener(`webglcontextlost`,$),document.removeEventListener(`visibilitychange`,ie),A&&(N&&A.deleteTexture(N),j&&A.deleteProgram(j),M&&A.deleteBuffer(M),A.getExtension(`WEBGL_lose_context`)?.loseContext()),A=null,j=null,M=null,N=null,delete e.dataset.mode)}}},s=null,c=()=>{s?.(),s=null;let e=document.querySelector(`[data-tidal]`);e&&(s=o(e)?.destroy??null)};document.addEventListener(`astro:before-swap`,()=>{s?.(),s=null},{once:!0}),document.readyState===`loading`?document.addEventListener(`DOMContentLoaded`,c,{once:!0}):c();