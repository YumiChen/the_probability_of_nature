import{a as e,i as t,l as n,n as r,o as i,r as a,s as o,t as s}from"./atmosphere-CKxHdpL6.js";import{D as c,E as l,F as u,I as d,O as f,d as p,h as m,n as h,o as g,r as _,s as v,t as y,u as b,v as x,y as S}from"./index-BULC8J1i.js";import{t as C}from"./BufferGeometryUtils-BEm0wyY_.js";var w=new S().makeRotationX(Math.PI/2);function T(e){return new x(e.map(([e,t])=>new u(e,t)),6).applyMatrix4(w)}function E(e,t,n,r,i,a){let o=n-e,s=r-t,c=Math.hypot(o,s),l=o/c,u=s/c,d=(n,r)=>{let c=e+o*n,d=t+s*n;return[[c-u*i*r,d+l*i*r,0],[c,d,a*r],[c+u*i*r,d-l*i*r,0],[c,d,-a*r]]},f=[[e,t,0],...d(.12,1),...d(.8,.8),[n,r,0]],m=[];for(let e=0;e<4;e++){let t=(e+1)%4;m.push(0,1+t,1+e,1+e,1+t,5+e,1+t,5+t,5+e,9,5+e,5+t)}let h=new g;return h.setAttribute(`position`,new p(f.flat(),3)),h.setIndex(m),h}function D(e){let t=e.map(e=>{let t=e.index?e.toNonIndexed():e;t!==e&&e.dispose();for(let e of Object.keys(t.attributes))e!==`position`&&t.deleteAttribute(e);return t}),n=C(t);return t.forEach(e=>e.dispose()),n.computeVertexNormals(),n}function O(e,t){let n=t<1,r=y(`dendrite`,e),i=[T([[0,.05],[.1,.045],[.15,0],[.1,-.045],[0,-.05]])],a=n?3+e:6+e,o=[];for(let t=1;t<=a;t++){let n=t/(a+1),i=e===1?.5*(1-n)+.08:.52*Math.sin(Math.PI*n**.75);o.push({t:.1+n*.85,len:i*(.7+r()*.45)})}let s=([e,t],n)=>[e*Math.cos(n)-t*Math.sin(n),e*Math.sin(n)+t*Math.cos(n)],c=(e,t,n,r,a)=>i.push(E(...s(e,n),...s(t,n),r,a));for(let e=0;e<6;e++){let t=e/6*Math.PI*2;c([0,0],[1,0],t,n?.034:.024,.03);for(let{t:e,len:r}of o)for(let i of[-1,1]){let a=[.5,i*.866],o=[e+a[0]*r,a[1]*r];if(c([e,0],o,t,n?.028:.017,.02),r>.24&&!n)for(let n of[.45,.7]){let i=[e+a[0]*r*n,a[1]*r*n],o=r*.36*(1.1-n);c(i,[i[0]+o*1.4,i[1]],t,.01,.012)}}}return D(i)}function k(e){let t=[[[0,.05],[.18,.05],[.22,.03],[.5,.03],[.56,.055],[.86,.055],[1,0]],[[0,.02],[.3,.02],[.36,.06],[.44,.06],[.5,.025],[.78,.025],[.84,.07],[.94,.06],[1,0]]][e],n=t.slice(0,-1).reverse().map(([e,t])=>[e,-t]),r=[T([...t,...n])];for(let e=0;e<6;e++){let t=e/6*Math.PI*2+Math.PI/6;for(let e of[.05,-.05]){let n=E(Math.cos(t)*.12,Math.sin(t)*.12,Math.cos(t)*.9,Math.sin(t)*.9,.022,.03);r.push(n.translate(0,0,e))}}return D(r)}function A(e){let t=e?.7:1,n=[T([[0,t*.55],[.2,t*.92],[.26,t],[.32,t*.95],[.32,-t*.95],[.26,-t],[.2,-t*.92],[0,-t*.55]])];if(e)for(let e of[-1,1]){let r=T([[0,.05],[.66,.05],[.74,0],[.66,-.05],[0,-.05]]);n.push(r.translate(0,0,e*t))}return D(n)}function j(e){let t=y(`fragment`,e),n=new m(.6,0),r=n.attributes.position,i=new Map,a=[.55+t()*.3,1.1+t()*.5,.45+t()*.3];for(let e=0;e<r.count;e++){let n=[r.getX(e),r.getY(e),r.getZ(e)].map(e=>e.toFixed(3)).join();i.has(n)||i.set(n,.62+t()*.6);let o=i.get(n);r.setXYZ(e,r.getX(e)*o*a[0],r.getY(e)*o*a[1],r.getZ(e)*o*a[2])}return D([n])}var M=`${i} uniform float uTime;
  float curtain(vec3 d, float base, float seed) {
    vec2 a = normalize(d.xz);
    float bend = washAt(a * 0.22 + seed + uTime * 0.0012), rays = washAt(a * vec2(2.3, 2.9) + bend * 0.5 + uTime * 0.002);
    float up = d.y - base - 0.34 * (bend - 0.5);
    return smoothstep(-0.015, 0.03, up) * exp(-max(up, 0.0) * (5.0 + 5.0 * rays)) * (0.35 + 0.9 * rays);
  }
  vec3 heavens(vec3 d) {
    float h = d.y;
    vec3 col = mix(${o(`#3f6180`)}, ${o(`#1a3560`)}, smoothstep(0.0, 0.22, h));
    col = mix(col, ${o(`#0c1838`)}, smoothstep(0.15, 0.8, h));
    col += ${o(`#4fae96`)} * curtain(d, 0.12, 0.1) * 0.80 + ${o(`#6a6fae`)} * curtain(d, 0.21, 0.6) * 0.42;
    // The salt technique: crystals that push pigment away read as stars
    vec2 g = d.xy / (abs(d.z) + 0.4) * 21.0; vec2 c = floor(g), q = fract(g) - 0.3 - 0.4 * vec2(hash21(c + 3.0), hash21(c + 8.0));
    col += ${o(`#b9cbd6`)} * step(0.80, hash21(c)) * smoothstep(0.075, 0.0, length(q)) * 0.55 * smoothstep(0.05, 0.3, h);
    float moon = dot(d, normalize(vec3(0.34, 0.235, -1.0)));
    col += ${o(`#7f9db5`)} * (0.16 * smoothstep(0.985, 0.9992, moon) + 0.05 * smoothstep(0.93, 1.0, moon));
    float face = smoothstep(0.99885, 0.99905, moon);
    return mix(col, mix(${o(`#a9b3b5`)}, ${o(`#7d8f9c`)}, smoothstep(0.35, 0.7, washAt(d.xy * 2.6))), face * 0.9);
  }
  vec3 land(vec3 d) {
    vec3 col = heavens(d);
    float far = ridge(d, 0.55, 0.3) * 0.30 - 0.06, near = ridge(d, 0.8, 0.75) * 0.19 - 0.06;
    // Snow faces and rock run diagonally down from the crest.
    vec2 q = normalize(d.xz);
    float faceA = washAt(q * 1.5 + vec2(1.5, -1.1) * (far - d.y)) - washAt(q * 1.5 + vec2(1.5, -1.1) * (far - d.y) + 0.035);
    float faceB = washAt(q * 2.1 + vec2(-1.7, 1.3) * (near - d.y) + 0.4) - washAt(q * 2.1 + vec2(-1.7, 1.3) * (near - d.y) + 0.435);
    float snow = smoothstep(-0.12, 0.10, d.y);
    vec3 a = mix(${o(`#35527a`)}, ${o(`#8fb0c6`)}, smoothstep(-0.05, 0.07, faceA) * snow);
    vec3 b = mix(${o(`#1b3354`)}, ${o(`#5f86a6`)}, smoothstep(-0.03, 0.08, faceB) * snow);
    // night mist pooling over the lake
    a = mix(a, ${o(`#4f7896`)}, smoothstep(0.10, -0.02, d.y) * 0.7);
    b = mix(b, ${o(`#3f6a88`)}, smoothstep(0.05, -0.02, d.y) * 0.6);
    col = mix(col, a, smoothstep(0.0, 0.004, far - d.y));
    return mix(col, b, smoothstep(0.0, 0.004, near - d.y));
  }
  vec3 landscape(vec3 d) {
    if (d.y > -0.02) return land(d);
    vec2 q = d.xz / -d.y; // the lake: a dull mirror with pressure cracks
    float crack = smoothstep(0.022, 0.0, abs(washAt(q * 0.055) - 0.5)) + 0.6 * smoothstep(0.02, 0.0, abs(washAt(q * 0.13 + 0.3) - 0.45));
    vec3 seen = land(normalize(vec3(d.x, -d.y * 0.8 + 0.02 * washAt(q * 0.2), d.z)));
    vec3 ice = mix(${o(`#1c3a55`)}, ${o(`#34607a`)}, washAt(q * 0.08 + 0.6));
    vec3 col = mix(ice, seen, 0.42) + ${o(`#7fa5b8`)} * crack * 0.20 * smoothstep(-0.02, -0.12, d.y);
    return mix(land(vec3(d.x, 0.0, d.z)), col, smoothstep(-0.02, -0.05, d.y));
  }
  // Deep night: the scenery is only a hint, so the crystals carry the light.
  // What shows is the paint itself: pools of indigo, and the lines they dried with.
  vec3 sky(vec3 d) {
    vec2 broad = skyWash(d * 0.8 + 0.3), small = skyWash(d.zxy * 2.1 + 0.6);
    vec3 night = mix(${o(`#01030a`)}, ${o(`#040e22`)}, smoothstep(0.38, 0.85, broad.x * 0.7 + small.x * 0.3));
    night *= 1.0 - 0.6 * broad.y;
    night += ${o(`#1b3f63`)} * (0.44 * broad.y * smoothstep(0.35, 0.7, small.x) + 0.24 * small.y);
    return night + landscape(d) * vec3(0.012, 0.020, 0.030);
  }`,N=`
  attribute vec3 aTint; attribute vec4 aRand;
  varying vec3 vWorld, vTint, vNormalW, vLocal; varying vec4 vRand;
  void main() {
    vLocal = position;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = wp.xyz; vTint = aTint; vRand = aRand;
    vNormalW = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`,P=`${e}${h}
  uniform float uClarity, uTime, uPane;
  uniform float uOutlined, uFocus;
  varying vec3 vWorld, vTint, vNormalW, vLocal; varying vec4 vRand;
  void main() {
    vec3 V = normalize(cameraPosition - vWorld), N = normalize(vNormalW), L = normalize(vec3(0.5, 0.75, 0.3));
    if (dot(N, V) < 0.0) N = -N;
    float facing = dot(N, V);
    vec4 water = texture2D(uPaint, vLocal.xy * 0.42 + vLocal.z * 0.3 + vRand.xy * 3.0);
    float light = dot(N, L) * 0.5 + 0.5 + (water.g - 0.5) * 0.22;
    vec3 col = mix(${o(`#1f5590`)}, ${o(`#4f9fc6`)}, smoothstep(0.2, 0.62, light));
    col = mix(col, ${o(`#a9d6e2`)}, smoothstep(0.58, 0.92, light) * 0.85);
    // refracted sky: green aurora from above, violet from below
    col = mix(col, ${o(`#5fae9f`)}, 0.35 * smoothstep(0.1, 0.9, refract(-V, N, 0.76).y * 0.5 + N.y * 0.5));
    col = mix(col, ${o(`#7a78b4`)}, 0.35 * smoothstep(0.1, 0.9, -N.y));
    col *= vTint;
    float rim = smoothstep(0.55, 0.05, facing);
    // A clear pane shows itself by its border: light travels inside and leaves at the edge.
    vec2 h = abs(vLocal.xy);
    rim = max(rim, uPane * smoothstep(0.84, 0.99, max(h.x, dot(h, vec2(0.5, 0.866))) / 0.866));
    col = mix(col, ${o(`#a9cdd6`)}, rim * 0.45);
    float glint = smoothstep(0.985, 0.996, dot(N, normalize(V + L)) + (water.g - 0.5) * 0.01);
    col = mix(col, ${o(`#dfeae8`)}, glint * 0.8);
    float pigment = 1.0 + (water.g - 0.5) * 0.7 + water.b * 0.4;
    #ifdef RICH // frost: salt blooms trapped in the glaze
      vec4 fine = texture2D(uPaint, vLocal.yx * 1.3 + vRand.zw * 3.0);
      pigment += fine.b * 0.35 + (fine.g - 0.5) * 0.35;
    #endif
    #ifdef SIMPLE
      pigment -= 0.3 * smoothstep(0.3, 0.1, facing);
    #endif
    col = dilute(col, pigment);
    // Light of their own: held inside the ice, gathered at the rims, slowly breathing. Blue, never white.
    float breath = 0.8 + 0.2 * sin(uTime * 0.7 + vRand.x * 40.0);
    col += ${o(`#4fa8e0`)} * vTint * vTint * (0.16 + 0.42 * rim + 0.16 * water.g) * breath;
    float dist = distance(vWorld, cameraPosition);
    col = mix(col, ${o(`#0b1a30`)}, (1.0 - exp(-dist * dist * 0.0007)) * 0.75);
    float alpha = clamp(uClarity + rim * (0.3 + 0.35 * uPane) + glint * 0.4 + water.b * 0.15, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha * smoothstep(0.6, 2.5, dist) * mix(0.12, 1.0, uFocus));
    gInk = vec4((viewMatrix * vec4(N, 0.0)).xy * 0.5 + 0.5, 0.05 + 0.95 * fract(vRand.x * 7.13 + vRand.y * 3.71), uOutlined * step(0.5, uFocus));
    ${s}
  }`,F=[[`#cfe6ff`,`#e6f4ff`],[`#f4fbff`,`#dff4ff`],[`#ddd4ff`,`#cfdcff`],[`#c4fff4`,`#d6fbff`]].map(e=>e.map(e=>new v(e))),I=0,L=[[.38,.7],[.55,1.15],[.32,.5],[.22,.55]];function R({uTime:e,quality:i}){let o=new c;o.add(a(M,{uTime:e}));let s=i.rich?{RICH:1}:i.simple?{SIMPLE:1}:{},u=(t,{outlined:n=I,pane:r=0}={})=>new f({defines:{...s},vertexShader:N,fragmentShader:P,uniforms:{uPaint:_,uTime:e,uFocus:{value:1},uClarity:{value:t},uOutlined:{value:n},uPane:{value:r}},transparent:!0,side:2}),p=new l,m=new n(o,{extent:[13,7.5,12],species:[{geometries:[k(0),k(1)],material:u(.13,{pane:1}),renderOrder:1,solid:{half:[.95,.95,.1]}},{geometries:[O(0,i.detail),O(1,i.detail),O(2,i.detail)],material:u(.95,{outlined:0}),solid:{half:[.98,.98,.08]}},{geometries:[A(0),A(1)],material:u(.6),solid:e=>({half:e.variant?[.68,.68,.85]:[.33,.33,1.05]})},{geometries:[j(0),j(1),j(2)],material:u(.55),solid:{half:[.36,.72,.42]}}],describe(e){let t=e.traits,[n,r]=L[e.category];e.tint=F[e.category][+(t[5]>.5)].toArray(),e.size=n+r*t[6]**1.8,e.orientation=new l().setFromEuler(new b((t[1]-.5)*2.2,(t[2]-.5)*2.2,t[3]*6.283)),e.axis=new d(t[4]-.5,t[5]-.5,.6).normalize(),e.spin=(t[1]-.5)*.22},pose(e,t,n,r){let i=e.traits;r.position.set(t.x+.5*Math.sin(n*.11+i[2]*6.283),t.y+.7*Math.sin(n*.08+i[3]*6.283),t.z+.5*Math.cos(n*.09+i[4]*6.283)),r.quaternion.copy(e.orientation).multiply(p.setFromAxisAngle(e.axis,n*e.spin)),r.scale.setScalar(e.size)}});return o.add(r({count:Math.round(420*i.scenery),extent:[17,11,17],color:`#b9d3dc`,size:.13,opacity:.6,uTime:e,twinkle:1,shape:`sparkle`,motion:`p += vec3(sin(t * 0.09 + s.x * 40.0), sin(t * 0.07 + s.y * 40.0), cos(t * 0.08 + s.z * 40.0)) * 0.9;`})),{scene:o,field:m,look:{bloom:[.24,.6,.42],line:`#16304c`,fade:[18,40],black:[.008,.012,.028],blur:{near:[0,.01,0],far:[1,1.7,9]}},view:{position:[-2,1,18],arriveFrom:[-1,.5,8],target:[0,0,0],distance:[3,32]},dispose(){t(o)}}}export{R as createWorld};