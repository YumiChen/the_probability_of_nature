import{D as e,O as t,b as n,c as r,m as i,p as a,s as o,u as s,w as c,y as l}from"./index-BULC8J1i.js";import{a as u,c as d,i as f,l as p,n as m,o as h,r as g,s as _,t as v}from"./atmosphere-CKxHdpL6.js";import{i as y,n as b,t as x}from"./builder-jaJhXHkm.js";var S=e=>{let t=e=>Math.sqrt(1-(1-Math.min(1,Math.max(0,e)))**2);return t(e/.05)*t((1-e)/.02)};function C(e,{length:t=1,height:n,width:r,rise:i=()=>0,rings:a=16,sides:o=12,color:s,part:c}){e.at(new l);let u=e=>e<.3?e*e/.51:e-.1235*(1-e)/.7;e.surface(a+5,o,(e,a)=>{let o=u(e),s=a*Math.PI*2,c=S(o);return[t*(.5-o),i(o)+n(o)*c*Math.cos(s),r(o)*c*Math.sin(s)]},{wrap:!0,color:(e,t)=>s(u(e),Math.cos(t*Math.PI*2)),part:c})}function w(e,t,n,r=[.8,0,0],i=5,a=4){e.at(new l),e.surface(i,a,t,{color:n,part:r})}var T=e=>{let t=Math.hypot(...e)||1;return e.map(e=>e/t)},E=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],D=(e,t)=>e.map((e,n)=>e-t[n]),O=({height:e,width:t,rise:n=()=>0},r,i)=>{let a=S(r);return[.5-r,n(r)+e(r)*a*i,t(r)*a*Math.sqrt(Math.max(0,1-i*i))]};function k(e,t,n,r,i){let a=.5-n,o=.001,s=(r-(t.rise?.(a)??0))/(t.height(a)*S(a)),c=O(t,a,s),u=T(D(O(t,a-o,s),c)),d=T(E(u,T(D(O(t,a,Math.min(1,s+o)),c)))),f=E(d,u);e.at(new l);for(let t of[-1,1])e.surface(8,18,(e,n)=>{let r=e*Math.PI/2,a=n*Math.PI*2,o=i*Math.sin(r)*Math.cos(a),s=i*Math.sin(r)*Math.sin(a),l=i*(.62*Math.cos(r)-.14),p=c.map((e,t)=>e+u[t]*o+f[t]*s+d[t]*l);return[p[0],p[1],t*p[2]]},{wrap:!0,part:[-1,0,0]})}function A(e,t,{reach:n,r,line:i=-.1,droop:a=.25,color:o=[.9,.82,.8],dark:s=[.1,.06,.07],part:c=[.5,0,0]}){let u=e=>{let[r,o,s]=O(t,n*e*e,i-a*e*e);return[r,o,e<0?-s:s]};e.at(new l);for(let t of[1,-1])e.surface(18,10,(e,n)=>{let i=e*2-1,a=n*Math.PI*2,o=r*(t>0?1:.88)*(1-.92*i*i),s=T(D(u(i+.01),u(i-.01))),c=T(E([0,1,0],s)),l=E(s,c),d=u(i),f=o*(t*.8+Math.cos(a)),p=o*((t>0?.3:.12)+1.05*Math.sin(a));return d.map((e,t)=>e+l[t]*f+c[t]*p)},{wrap:!0,part:c,color:(e,n)=>b(o,s,y(.35,.85,-t*Math.cos(n*Math.PI*2)))})}var j=(e,t,n)=>Math.sin(Math.PI*e**+t)**+n;function M(e,t){let n=new x(t),r=e?.27:.33,i=e=>(r*j(Math.min(1,e*.93+.02),.72,.85)+.012)*b([.62],[1],y(-.02,.15,e))[0],a=e=>.125*j(Math.min(1,e*.93+.02),.62,.7)+.006;C(n,{height:i,width:a,color:(e,t)=>b([1,1,1],[1.15,1.1,.95],y(.1,-.8,t)),part:[1,0,0]});for(let t of[1,-1])w(n,(n,r)=>{let a=.22-n*.6,o=(e?.16:.3)*Math.sin(Math.PI*Math.min(1,n*.8+.12))**1.3;return[a-r*r*(e?.14:.32),t*(i(.5-a)*.94+o*r),0]},(e,t)=>b([.9,.85,.8],[.75,.55,.7],t),[.9,0,0],10,4);w(n,(e,t)=>{let n=t*2-1;return[-.47-e*(.17+.09*n*n),n*(.03+.16*e**.7),0]},e=>b([1,1,.9],[.8,.65,.75],e));for(let e of[-1,1])w(n,(t,n)=>[.12-t*.17,-.05-(n-.4)*.13*t,e*(.112+t*.09)],[1,.95,.8],[.7,0,0],3,2);return k(n,{height:i,width:a},.345,.045,.042),A(n,{height:i,width:a},{reach:.028,r:.0125,line:-.08,droop:.08,color:[.86,.8,.78],part:[1,0,0]}),n.build()}function N(e,t){let n=new x(t),r=e=>.03+.215*y(-.12,.5,e)*(1-.86*y(.5,.98,e)),i=e=>.022+.085*y(-.05,.42,e)*(1-.9*y(.45,1,e)),a=e=>.025*(1-y(0,.4,e));C(n,{height:r,width:i,rise:a,rings:22,sides:16,color:()=>[1,1,1],part:[1,0,0]});let o=[.8,.84,.8],s=[.55,.66,.74];for(let e of[1,-1])w(n,(t,n)=>{let i=-.1-t*.31,a=.15*Math.sin(Math.PI*(.2+.72*t))**.8;return[i-n*.09,e*(r(.5-i)*.93+a*n),0]},(e,t)=>b(o,s,.5+.5*Math.sin(e*44)*(1-.5*t)),(e,t)=>[0,0,t],14,4);w(n,(e,t)=>[.11-e*.15-t*.075*(1-e),.205+.19*t*(1-e)**1.4+.015*Math.sin(e*3),0],e=>b([.12,.12,.17],[.55,.42,.28],y(.05,.4,e)),[0,0,0],5,4),w(n,(e,t)=>{let n=t*2-1;return[-.475-e*(.21-.035*n*n),n*(.032+.115*e**.8),0]},(e,t)=>b([.62,.64,.66],[.42,.44,.5],.5+.5*Math.sin(t*50)),e=>[0,0,.25*e],5,10);for(let e of[-1,1])w(n,(t,n)=>[.045-t*.12,-.02-(n-.45)*.14*t**.7,e*(.103+t*.055)],o,[0,0,.3],4,4);return k(n,{height:r,width:i,rise:a},.15,.15,.029),A(n,{height:r,width:i,rise:a},{reach:.028,r:.012,line:-.05,droop:.05,color:[.24,.4,.6],part:[0,0,0]}),n.build()}function P(e,t){let n=new x(t),r=e=>.105*j(Math.min(1,e*.95+.015),.7,.85)+.007,i=e=>r(e)*.62;return C(n,{height:r,width:i,rings:12,sides:8,color:(e,t)=>b([1.1,1.12,1.15],[.16,.42,.85],y(.32,.42,t)),part:[.8,0,0]}),w(n,(e,t)=>{let n=t*2-1;return[-.47-e*(.05+.17*Math.abs(n)),n*(.012+.13*e),0]},[.6,.85,1],[.4,0,0],3,4),w(n,(e,t)=>[.08-e*.16-t*.07,.095+t*.07*(1-e),0],[.4,.65,.95],[.4,0,0],3,1),w(n,(e,t)=>[-.08-e*.15-t*.05,-.075+e*.02-t*.05*(1-e),0],[.7,.9,1],[.4,0,0],3,1),k(n,{height:r,width:i},.385,.016,.024),A(n,{height:r,width:i},{reach:.026,r:.0058,line:0,droop:.1,color:[.62,.7,.76],part:[.4,0,0]}),n.build()}function F(e,t){let n=new x(t),r=e=>.036*y(-.04,.07,e)*(1-.8*y(.55,1,e))+.002,i=e=>r(e)*.62;C(n,{height:r,width:i,rings:34,sides:8,color:(e,t)=>b([1,1,1],[.6,.62,.85],y(.3,.45,t)),part:[1,0,0]});let a=e?.075:.045;for(let e of[1,-1])w(n,(t,n)=>{let i=.42-t*.94,o=(e>0?a:a*.55)*Math.sin(Math.PI*Math.min(1,t*.93+.05))**.5*(1+.18*Math.sin(t*60));return[i-n*.03,e*(r(.5-i)*.9+o*n),0]},(e,t)=>b([.8,.9,1],[1.5,.9,1],t),(e,t)=>[.85,.12*t,0],34,2);return k(n,{height:r,width:i},.44,.011,.0125),A(n,{height:r,width:i},{reach:.03,r:.0036,line:0,droop:.12,color:[.85,.85,.92],part:[1,0,0]}),n.build()}function I(e,t){let n=new x(t),r=e=>.17*j(Math.min(1,e*.96+.02),.55,.9)+.008,i=e=>r(e)*.75,a=e=>-.02*Math.sin(e*3);C(n,{height:r,width:i,rise:a,color:(e,t)=>b([.1,.16,.42],[.035,.05,.2],y(-.6,.6,t)),part:[0,0,0]});let o=e=>[.24+.36*e,.14+.2*Math.sin(e*2.35),0];n.surface(8,4,(e,t)=>{let n=t*Math.PI*2,[r,i]=o(e),a=.0045;return[r+Math.cos(n)*a,i+Math.cos(n)*a,Math.sin(n)*a]},{wrap:!0,color:[.1,.25,.25],part:e=>[.6,.3*e,0]}),n.sphere(o(1),.027,{color:[1,1,1],part:[1,3.2,0]},6,8);for(let e of[1,-1])w(n,(t,n)=>[-.12-t*.26-n*.1,e*(r(.62+t*.26)*.9+.1*n*Math.sin(Math.PI*(.15+.8*t))),0],[.6,.8,.95],(e,t)=>[.9,.4*t,0],5,2);return w(n,(e,t)=>{let n=t*2-1;return[-.47-e*(.24-.07*n*n),n*(.02+.13*e),.01*Math.sin(t*20)*e]},[.65,.85,1],e=>[.95,.55*e,0],4,6),k(n,{height:r,width:i,rise:a},.355,.035,.036),A(n,{height:r,width:i,rise:a},{reach:.06,r:.0105,line:0,droop:.12,color:[.09,.14,.36],dark:[.02,.02,.05],part:[0,0,0]}),n.build()}var L=`uniform float uTime;
  float net(vec2 q) { return smoothstep(0.10, 0.0, abs(washAt(q + uTime * 0.006) - washAt(q * 1.27 + 0.4 - uTime * 0.005))); }
  vec3 sky(vec3 d) {
    float h = d.y;
    vec3 col = mix(${_(`#0b5a86`)}, ${_(`#1b8cb0`)}, smoothstep(-0.4, 0.1, h));
    col = mix(col, ${_(`#4fb3bf`)}, smoothstep(0.0, 0.42, h));
    col = mix(col, ${_(`#b9e4d6`)}, smoothstep(0.30, 0.95, h));
    float sun = max(0.0, dot(d, normalize(vec3(-0.42, 0.75, -0.6))));
    col = mix(col, ${_(`#e9f4dc`)}, 0.75 * pow(sun, 7.0));
    if (h > 0.08) col = mix(col, ${_(`#f1f8e6`)}, net(d.xz / h * 0.16) * smoothstep(0.08, 0.6, h) * 0.55);
    // Reef walls, paler the further away they stand
    vec3 near = ${_(`#175e78`)};
    col = mix(col, mix(col, near, 0.35), smoothstep(0.0, 0.03, ridge(d, 0.30, 0.2) * 0.62 - 0.24 - h));
    col = mix(col, mix(col, near, 0.60), smoothstep(0.0, 0.02, ridge(d, 0.42, 0.7) * 0.60 - 0.34 - h));
    if (h < -0.06) {
      vec2 q = d.xz / -h;
      vec3 sand = mix(${_(`#8fa98f`)}, ${_(`#d3cba0`)}, washAt(q * 0.11)) * mix(0.72, 1.15, net(q * 0.13));
      col = mix(col, sand * ${_(`#a9d6d8`)}, smoothstep(0.10, 0.75, -h) * 0.8);
    }
    return col;
  }`,R=`
  uniform float uTime;
  float caustic(vec3 p) {
    vec2 q = p.xz * 0.9 + p.y * 0.2;
    return smoothstep(0.085, 0.06, abs(vnoise(q + uTime * 0.25) - vnoise(q * 1.25 + 5.0 - uTime * 0.2)));
  }`,z=(e,t,n,r)=>`
  float s = clamp(0.5 - transformed.x, 0.0, 1.4);
  float wave = sin(s * ${t.toFixed(2)} - uTime * ${n.toFixed(2)} * (0.8 + 0.4 * aRand.x) + aRand.y * 6.283);
  transformed.z += wave * ${e.toFixed(3)} * mix(${r.toFixed(2)}, 1.0, s * s);`,B=({skin:e,eye:[t,n,r],gill:[i,a,o],nose:[s,c]})=>{let l=e=>e.toFixed(4);return`if (${e}) {
    vec2 g = (pl.xy - vec2(${l(i+o*.62)}, ${l(a)})) / vec2(${l(o*.62)}, ${l(o)});
    float rim = length(g) - 1.0, behind = smoothstep(0.25, -0.35, g.x);
    diffuseColor.rgb *= 1.0 - 0.50 * smoothstep(0.10, 0.0, abs(rim - 0.05)) * behind;
    diffuseColor.rgb *= 1.0 + 0.16 * smoothstep(0.14, 0.0, abs(rim + 0.12)) * behind;
    diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(1.45, 1.0, length(vLocal.xy - vec2(${l(t)}, ${l(n)})) / ${l(r)});
    diffuseColor.rgb *= 1.0 - 0.65 * smoothstep(1.2, 0.6, length((vLocal.xy - vec2(${l(s)}, ${l(c)})) / vec2(${l(r*.2)}, ${l(r*.13)})));
  }`},V=(e,t)=>`{
    vec2 q = vLocal.xy / ${e.toFixed(4)}; q.x += 0.5 * mod(floor(q.y), 2.0); q = fract(q) - vec2(0.5);
    float plate = smoothstep(0.62, 0.86, length(vec2(q.x - 0.32, q.y * 1.15))), px = fwidth(vLocal.x) / ${e.toFixed(4)};
    diffuseColor.rgb *= 1.0 - ${t.toFixed(2)} * (plate - 0.25) * smoothstep(0.32, 0.12, px) * smoothstep(0.33, 0.24, vLocal.x);
  }`,H=(e,t)=>`{
    float k = ${e} * ${t.toFixed(1)}; diffuseColor.rgb *= 1.0 - 0.24 * smoothstep(0.25, 0.0, abs(fract(k) - 0.5)) * smoothstep(0.5, 0.2, fwidth(k));
  }`,U=(e,t)=>({surface:`
    bool isEye = vPart.x < -0.5;
    if (isEye) {
      float r = vSurf.x, px = fwidth(r) + 1e-4;
      vec3 c = mix(${_(e)} * (0.75 + 0.6 * water.g), ${_(e)} * 0.42, smoothstep(0.62, 0.9, r));
      c = mix(${_(t)}, c, smoothstep(0.52, 0.60, r));
      c = mix(vec3(0.006, 0.008, 0.012), c, smoothstep(0.50 - px, 0.50 + px, r));
      diffuseColor.rgb = mix(c, vec3(0.02, 0.022, 0.03), smoothstep(0.86, 0.95, r));
      totalEmissiveRadiance = vec3(0.0);
    }`,finish:`
    if (isEye) {
      float level = exp(-0.06 * clamp(11.0 - vWorld.y, 0.0, 26.0)); // sunlight left at this depth, 1 at the surface
      cel = paint * mix(0.50, 1.15, smoothstep(-0.5, 0.8, ndl)) * (0.65 + 0.6 * level);
      // the bright water surface, mirrored faintly along the upper dome
      vec3 seen = (vec4(reflect(-V, N), 0.0) * viewMatrix).xyz;
      cel += ${_(`#6fb6c6`)} * smoothstep(0.35, 0.95, seen.y) * (0.10 + 0.35 * level);
      // the sun itself
      float gap = acos(clamp(dot(N, normalize(L + V)), -1.0, 1.0)), size = 0.10 + 0.20 * level;
      cel = mix(cel, ${_(`#fff6df`)}, smoothstep(size, size * 0.45, gap) * smoothstep(0.0, 0.35, ndl) * clamp(1.5 * level, 0.0, 1.0));
    }`}),W=[U(`#b9772c`,`#f0cf7a`),U(`#a9b9bd`,`#e4e6d2`),U(`#8c9a3c`,`#dfe08a`),U(`#2f7f8c`,`#8fe0d0`),U(`#a8612a`,`#e9b860`)],G=[`float body = smoothstep(0.002, 0.006, abs(vLocal.z)) * step(0.7, vPart.x);
    float x = pl.x + 0.05 * sin(pl.y * 9.0 + vRand.y * 6.0);
    float wave = sin(x * mix(13.0, 17.0, vRand.z) + vRand.x * 2.0) * step(x, 0.24);
    float belly = 1.0 - smoothstep(-0.20, 0.02, pl.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${_(`#fff3dc`)}, belly * body * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.95, 0.9), smoothstep(0.2, 0.5, wave) * vPart.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${_(`#3b4468`)}, smoothstep(0.55, 0.8, wave) * vPart.x);
    if (body > 0.5) ${V(.03,.42)}
    if (vPart.x > 0.65 && vPart.x < 0.95) ${H(`(vPart.x > 0.85 ? vSurf.x * 2.0 : vSurf.y)`,13)}
    ${B({skin:`vPart.x > 0.97 && vLocal.x < 0.49`,eye:[.345,.045,.042],gill:[.215,0,.125],nose:[.415,.035]})}`,`
    float stripe = (1.0 - cut(0.014, abs(pl.y - 0.018))) * step(0.7, vPart.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${_(`#e8c65a`)}, stripe);
    if (vPart.x > 0.7) ${V(.022,.35)}
    ${B({skin:`vPart.x > 0.7`,eye:[.385,.016,.024],gill:[.305,0,.055],nose:[.435,.018]})}`,`
    float bars = smoothstep(0.1, 0.75, sin(pl.x * 46.0 + cos(pl.y * 70.0) * 0.9)) * step(pl.x, 0.36);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${_(`#6d78b8`)}, bars * step(0.5, vPart.x));
    ${B({skin:`vPart.x > 0.97 && vLocal.x < 0.49`,eye:[.44,.011,.0125],gill:[.385,0,.026],nose:[.472,.011]})}`,`
    float pulse = 0.55 + 0.45 * sin(uTime * 1.1 + pl.x * 7.0 + vRand.x * 6.283);
    float glow = 0.0;
    for (int k = 0; k < 2; k++) {
      float row = float(k) * 0.07 - 0.055, pitch = 0.07;
      vec2 q = vec2(mod(pl.x + float(k) * 0.035, pitch) - pitch * 0.5, pl.y - row - 0.03 * sin(pl.x * 5.0));
      glow += (1.0 - cut(0.0145 - float(k) * 0.003, length(q))) * step(abs(pl.x - q.x + 0.09), 0.31); // whole lamps only
    }
    glow *= step(vPart.x, 0.01) * step(vPart.y, 0.01);
    totalEmissiveRadiance += vTint * glow * (0.5 + 1.1 * pulse);
    ${B({skin:`abs(vPart.x) < 0.01 && vPart.y < 0.01`,eye:[.355,.035,.036],gill:[.235,-.02,.1],nose:[.425,.03]})}`,`
    if (vPart.x > 0.9) {
      float x = vLocal.x + (water.g - 0.5) * 0.018, y = vLocal.y + (water.r - 0.5) * 0.006;
      float front = 0.135 + 0.10 * max(y, 0.0) + 0.45 * min(y, 0.0), back = 0.045 + 0.30 * max(y, 0.0) + 1.45 * min(y, 0.0);
      vec3 gold = ${_(`#e9b93c`)}, blue = ${_(`#6fa9d2`)}, black = ${_(`#23212c`)};
      // olive-gold back, fading to white on cheek and belly
      float below = max(smoothstep(0.075, -0.035, y) * step(back, x), smoothstep(-0.02, -0.10, y) * step(back, x));
      diffuseColor.rgb = mix(diffuseColor.rgb, ${_(`#f6efe2`)}, below);
      diffuseColor.rgb = mix(diffuseColor.rgb, dilute(diffuseColor.rgb, 1.5), 0.5 * smoothstep(0.86, 1.0, max(abs(sin((x + y) * 62.0)), abs(sin((x - y) * 62.0))))); // plated scales
      float wedge = (-0.215 - x) * 0.85 - abs(y); // > 0 inside the tail wedge
      diffuseColor.rgb = mix(diffuseColor.rgb, gold, smoothstep(0.012, 0.007, abs(wedge + 0.055)) * step(x, -0.12));
      float slash = min(front - x, x - back);
      diffuseColor.rgb = mix(diffuseColor.rgb, blue, smoothstep(0.018, 0.012, abs(x - front - 0.014)));
      diffuseColor.rgb = mix(diffuseColor.rgb, gold, smoothstep(0.017, 0.012, abs(back - x - 0.013)) * step(y, 0.16));
      diffuseColor.rgb = mix(diffuseColor.rgb, black, smoothstep(-0.002, 0.004, slash));
      diffuseColor.rgb = mix(diffuseColor.rgb, gold, smoothstep(0.016, 0.011, abs(wedge)));
      diffuseColor.rgb = mix(diffuseColor.rgb, black, smoothstep(0.012, 0.018, wedge));
      // red where the pectoral fin joins, blue above the lips
      diffuseColor.rgb = mix(diffuseColor.rgb, ${_(`#d0452f`)}, smoothstep(1.1, 0.8, length((vec2(x, y) - vec2(0.058, -0.03)) / vec2(0.022, 0.042))));
      diffuseColor.rgb = mix(diffuseColor.rgb, blue, smoothstep(0.462, 0.474, x));
    }
    ${B({skin:`vPart.x > 0.9`,eye:[.15,.15,.029],gill:[.075,.03,.075],nose:[.195,.145]})}`],K=[[`#e8853a`,`#edbb45`,`#d9604f`,`#f0d58a`,`#d97f9b`],[`#dfeaec`,`#cfe1e6`,`#eef0ea`],[`#5b8fc4`,`#4fb0b8`,`#8a86c4`,`#cf8391`],[`#5fe0c0`,`#7fcfe6`,`#a5e6a8`,`#b3a3e6`],[`#c9954a`,`#c08a4c`,`#b99a52`]].map(e=>e.map(e=>new o(e))),q=[{size:[.85,1.6],loop:[.8,2.2],bob:.45,speed:[.1,.22]},{size:[.5,.75],loop:[3,3.6],bob:.5,speed:[.26,.29]},{size:[2.6,4.4],loop:[2.6,5],bob:.9,speed:[.07,.13]},{size:[.8,1.5],loop:[.7,1.6],bob:.7,speed:[.06,.13]},{size:[1.25,1.9],loop:[.9,2],bob:.35,speed:[.07,.15]}],J=(e,t)=>e[0]+(e[1]-e[0])*t;function Y(e,r){let a=new i,o=new c(1,1,1,1),s=new t({transparent:!0,depthWrite:!1,blending:2,side:2,uniforms:{uTime:e},vertexShader:`varying vec2 vUv; varying float vSeed; varying float vDepth;
      void main() { vUv = uv; vSeed = modelMatrix[3].x * 1.7 + modelMatrix[3].z;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,fragmentShader:`${u} uniform float uTime; varying vec2 vUv; varying float vSeed; varying float vDepth; ${h}
      void main() {
        float n = vnoise(vec2(vUv.x * 7.0 + vSeed, uTime * 0.09 + vSeed));
        float a = smoothstep(0.42, 0.9, n);
        a *= smoothstep(0.0, 0.9, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        gl_FragColor = vec4(${_(`#8fe0dc`)}, a * 0.22 * smoothstep(3.0, 14.0, vDepth));
        gInk = vec4(0.0);
        ${v}
      }`});for(let e=0;e<r;e++){let t=new n(o,s);t.position.set((e-(r-1)/2)*(40/r)+Math.sin(e*5)*2,4,Math.sin(e*2.4)*11-3),t.scale.set(11,36,1),t.rotation.z=.2,a.add(t)}return a}function X({uTime:t,quality:n}){let i=new e;i.fog=new a(`#2f8ba6`,.032),i.add(g(L,{uTime:t}));let o=new r(`#ffffff`,1);o.position.set(-5,14,7),i.add(o);let c=(e,r)=>d(n,{uniforms:{uTime:t},hasParts:!0,vertexColors:!0,side:2,vertexPars:`uniform float uTime;`,deform:r,fragmentPars:R,surface:G[e]+W[e].surface,shade:`#7f9ec4`,edge:.02,gloss:.5,glossSize:.12,through:.3,sun:`#fbf6dd`,sky:`#bfe3ea`,finish:(n.simple?``:`cel = mix(cel, min(paint * 1.25 + 0.16, vec3(1.0)), caustic(vWorld) * lit * smoothstep(0.55, 0.85, up) * 0.5);`)+W[e].finish}),l=new s,u=new p(i,{extent:[15,6.8,13],species:[{geometries:[M(0,n.detail),M(1,n.detail)],material:c(0,z(.07,3.6,3.6,.08)),solid:e=>({half:[.62,e.variant?.38:.52,.19],center:[-.1,0,0]})},{geometries:[P(0,n.detail)],material:c(1,z(.075,5,7.5,.12)),solid:{half:[.6,.14,.11],center:[-.09,0,0]}},{geometries:[F(0,n.detail),F(1,n.detail)],material:c(2,z(.062,11,2.6,.35)),solid:{half:[.55,.11,.09],center:[-.02,0,0]}},{geometries:[I(0,n.detail)],material:c(3,z(.06,3.2,2.2,.05)),solid:{half:[.66,.24,.18],center:[-.05,.04,0]}},{geometries:[N(0,n.detail)],material:c(4,`${z(.018,2.4,2.4,.05)}
        transformed.z += aPart.z * 0.045 * sin(position.x * 24.0 + uTime * 5.5 + aRand.y * 6.283);`),solid:{half:[.62,.33,.16],center:[-.09,.02,0]}}],describe(e){let t=e.traits,n=q[e.category],r=K[e.category];e.tint=r[Math.floor(t[5]*r.length)].clone().offsetHSL((t[6]-.5)*.03,0,0).toArray(),e.size=J(n.size,t[6]),e.loop=J(n.loop,t[4]),e.speed=J(n.speed,t[3]),e.bob=n.bob,e.phase=t[2]*Math.PI*2,e.category!==1&&t[1]>.5&&(e.speed*=-1)},pose(e,t,n,r){let i=e.category===1,a=i?t.x*.13+t.z*.1:e.phase,o=i?.27:e.speed,s=o*n+a,c=.7*o*n+(i?a*2:e.phase*2.3);r.position.set(t.x+e.loop*Math.cos(s),t.y+e.bob*Math.sin(c),t.z+e.loop*Math.sin(s));let u=-e.loop*o*Math.sin(s),d=e.loop*o*Math.cos(s),f=e.bob*.7*o*Math.cos(c);l.set(-Math.sign(o)*.12,Math.atan2(-d,u),Math.atan2(f,Math.hypot(u,d)),`YZX`),r.quaternion.setFromEuler(l),r.scale.setScalar(e.size)}}),h=Y(t,n.simple?3:7);return i.add(h,m({count:Math.round(230*n.scenery),extent:[20,12,20],color:`#e4f4ee`,size:.17,opacity:.8,uTime:t,shape:`bubble`,motion:`p.y = mod(p.y + t * (0.35 + s.x * 0.5) + 12.0, 24.0) - 12.0; p.x += sin(t * 0.9 + s.y * 30.0) * 0.25;`})),{scene:i,field:u,look:{bloom:[.14,.7,.9],line:`#24405a`,fade:[18,42],blur:{near:[0,.01,0],far:[1,1.7,9]}},view:{position:[2,.5,21],arriveFrom:[9,5,30],target:[0,0,0],distance:[4,34],polar:[.6,2.4]},update(e){for(let t of h.children)t.rotation.y=Math.atan2(e.position.x-t.position.x,e.position.z-t.position.z)},dispose(){f(i)}}}export{X as createWorld};