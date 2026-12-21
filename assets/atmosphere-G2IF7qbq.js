import{E as e,I as t,O as n,S as r,T as i,_ as a,a as o,b as s,g as c,k as l,l as u,n as d,o as f,r as p,s as m,x as h,y as g}from"./index-CX9zM4NL.js";var _=5600,v=1.6,y=1.1,b=3,x=e=>e*e*(3-2*e),S=class{constructor(n,{species:r,extent:i,describe:o,pose:s}){this.extent=i,this.describe=o,this.pose=s,this.active=r.map(()=>[]),this.leaving=[],this.present=r.map(()=>0),this.size=1,this.scale=1,this.mode=`uniform`,this.glide=1,this.focus=null,this.focusUniforms=r.map(({material:e})=>e.userData.focus??e.uniforms.uFocus),this.meshes=r.map(({geometries:e,material:t,shadows:r,renderOrder:i=0})=>{let o=r&&t.userData.createDepthMaterial();return e.map(e=>{let s=new a(e,t,_);return s.instanceMatrix.setUsage(u),e.setAttribute(`aTint`,new c(new Float32Array(_*3),3)),e.setAttribute(`aRand`,new c(new Float32Array(_*4),4)),s.frustumCulled=!1,s.renderOrder=i,s.count=0,s.castShadow=s.receiveShadow=!!r,r&&(s.customDepthMaterial=o),n.add(s),s})}),this.membershipChanged=!0,this.out={position:new t,quaternion:new e,scale:new t},this.base=new t,this.matrix=new g}setPopulation(e,t){for(let e of this.active)for(let t of e)t.life>0&&this.leaving.push(t);this.population=e,this.mode=t,this.glide=1,this.active=this.active.map(()=>[]),this.present=this.active.map(()=>0),this.membershipChanged=!0}setRates(e){return e.map((e,t)=>{let n=this.population.objectsAt(t,e),r=this.active[t],i=r.length===0&&n.length>1;for(let e=r.length;e<n.length;e++)r.push(this.#e(n[e],i));return this.present[t]=n.length,n.length})}setMode(e){if(e===this.mode)return;let t=x(this.glide);for(let n of this.active)for(let r of n)r.from=r.from.map((e,n)=>e+(r.to[n]-e)*t),r.to=r.object.positions[e];this.mode=e,this.glide=0}#e(e,t){let n=e.traits,r={object:e,category:e.category,traits:n,variant:Math.floor(n[0]*this.meshes[e.category].length),life:t?-n[7]*1.1:0,from:e.positions[this.mode],to:e.positions[this.mode],tint:[1,1,1]};return this.describe(r),r}update(e,t){this.glide=Math.min(1,this.glide+e/b),this.focusUniforms.forEach((t,n)=>{t.value+=(+(this.focus===null||this.focus===n)-t.value)*Math.min(1,e*6)});let n=x(this.glide),r=this.meshes.map(e=>e.map(()=>0));this.active.forEach((i,a)=>{let o=this.present[a];for(let a=0;a<i.length;a++)this.#t(i[a],a<o,e,t,n,r)}),this.leaving=this.leaving.filter(n=>(this.#t(n,!1,e,t,1,r),n.life>0)),this.meshes.forEach((e,t)=>e.forEach((e,n)=>{let i=r[t][n];e.count=i,e.visible=i>0;let{aTint:a,aRand:o}=e.geometry.attributes,s=this.membershipChanged?[e.instanceMatrix,a,o]:[e.instanceMatrix];for(let e of s)e.clearUpdateRanges(),e.addUpdateRange(0,i*e.itemSize),e.needsUpdate=!0})),this.membershipChanged=this.nextMembershipChanged??!1,this.nextMembershipChanged=!1}#t(e,t,n,r,i,a){let o=e.life>0;if(e.life=t?Math.min(1,e.life+n/v):Math.max(e.life>0?0:e.life,e.life-n/y),!t&&!o||(o!==e.life>0&&(this.membershipChanged=!0,this.nextMembershipChanged=!0),e.life<=0))return;let s=this.meshes[e.category][e.variant],c=a[e.category][e.variant];if(c>=_)return;a[e.category][e.variant]++;let{from:l,to:u}=e,{extent:d,scale:f,base:p,out:m}=this;p.set((l[0]+(u[0]-l[0])*i)*d[0]*f,(l[1]+(u[1]-l[1])*i)*d[1]*f,(l[2]+(u[2]-l[2])*i)*d[2]*f),this.pose(e,p,r,m),m.scale.multiplyScalar(this.size*x(e.life)),this.matrix.compose(m.position,m.quaternion,m.scale).toArray(s.instanceMatrix.array,c*16),s.geometry.attributes.aTint.array.set(e.tint,c*3);let h=s.geometry.attributes.aRand.array,g=c*4;h[g]=e.traits[1],h[g+1]=e.traits[2],h[g+2]=e.traits[3],h[g+3]=e.traits[4]}},C=0,w=e=>`vec3(${new m(e).toArray().map(e=>e.toFixed(5)).join(`, `)})`,T=`layout(location = 1) out highp vec4 gInk;
`,E=`
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.28 * vnoise(p * 2.1 + 7.3) + 0.17 * vnoise(p * 4.3 + 2.7); }
  // 1 at the middle of a round puff, falling to 0 at its rim
  float puff(vec2 p) {
    vec2 i = floor(p), f = fract(p); float d = 1.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), o = vec2(hash21(i + g), hash21(i + g + 17.7)), r = g + o - f;
      d = min(d, dot(r, r));
    }
    return 1.0 - sqrt(d);
  }
  // Repeating 0..1..0 ramp; unlike fract() it has no jump for cut() to trip over
  float zigzag(float x) { return abs(fract(x) - 0.5) * 2.0; }
  // Hard edge that stays one pixel soft at any distance
  float cut(float edge, float x) { float w = fwidth(x) + 1e-5; return smoothstep(edge - w, edge + w, x); }
`;function D(e,t={}){let n=`paint-${C++}`,i={instanced:!0,hasParts:!1,uniforms:{},vertexPars:``,fragmentPars:``,deform:``,worldOffset:``,surface:``,finish:``,shade:`#8a7ac8`,edge:0,gloss:0,glossSize:.12,through:0,grain:.45,sun:`#fff3dc`,sky:`#cfe0f2`,outlined:!0,dissolve:[1.4,4],side:0,vertexColors:!1,flatShading:!1,...t},a={value:1},o=!e.simple&&i.outlined,s=`varying vec3 vTint, vPart, vLocal, vWorld; varying vec4 vRand; varying vec2 vSurf;
`,c=e=>Number(e).toFixed(4),l=e=>{Object.assign(e.uniforms,i.uniforms,{uPaint:p,uFocus:a}),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
        ${i.instanced?`attribute vec3 aTint; attribute vec4 aRand;`:`const vec3 aTint = vec3(1.0); const vec4 aRand = vec4(0.5);`}
        ${i.hasParts?`attribute vec3 aPart; attribute vec2 aSurf;`:`const vec3 aPart = vec3(1.0, 0.0, 0.0); const vec2 aSurf = vec2(0.5);`}
        ${s}${i.vertexPars}`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
        vPart = aPart; vRand = aRand; vLocal = position; vSurf = aSurf;
        vTint = mix(vec3(1.0), aTint, aPart.x);
        ${i.deform}`).replace(`#include <project_vertex>`,`
        vec4 wp = modelMatrix * ${i.instanced?`instanceMatrix *`:``} vec4(transformed, 1.0);
        ${i.worldOffset}
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`).replace(`#include <worldpos_vertex>`,`#include <worldpos_vertex>
        #ifdef USE_SHADOWMAP
          worldPosition = wp; // look up shadows where the vertex really is
        #endif`)},u=new r({side:i.side,vertexColors:i.vertexColors,flatShading:i.flatShading});return u.customProgramCacheKey=()=>n,u.onBeforeCompile=t=>{l(t),t.fragmentShader=t.fragmentShader.replace(`#include <common>`,`#include <common>
${T}${s}${E}${d}uniform float uFocus;
${i.fragmentPars}`).replace(`#include <color_fragment>`,`#include <color_fragment>
        ${i.instanced&&i.outlined?`// Dissolve whatever drifts into the lens (interleaved gradient dither).
        float nearness = smoothstep(${c(i.dissolve[0])}, ${c(i.dissolve[1])}, vViewPosition.z);
        if (nearness < 1.0 && nearness <= fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;`:``}
        diffuseColor.rgb *= vTint;
        // One look-up gives this spot its wash (g) and drying lines (b); pl is a position with a hand-drawn wobble.
        vec4 water = texture2D(uPaint, (vLocal.xy + vLocal.z * vec2(0.71, 0.43)) * ${c(i.grain)} + vRand.xy * 3.0);
        ${o?`vec4 fine = texture2D(uPaint, (vLocal.zy + vLocal.x * vec2(0.37, 0.81)) * ${c(i.grain*2.7)} + vRand.zw * 3.0);`:``}
        float rise = 1.0; // 0 where something meets the ground: it shares the soil's paint and has no outline
        vec3 pl = vLocal + (water.g - 0.5) * 0.035;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
        ${i.surface}
        totalEmissiveRadiance = (totalEmissiveRadiance + diffuseColor.rgb * vPart.y) * uFocus;`).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
        vec3 N = normal, V = normalize(vViewPosition), L = directionalLights[0].direction;
        float reached = smoothstep(0.04, 0.96, directLight.color.g / directionalLights[0].color.g); // cast shadows
        float ndl = dot(N, L), facing = dot(N, V), wobble = (water.g - 0.5) * 0.5;
        // The form turns softly, then a second wash is laid on dry paper and dries with a torn edge.
        float turn = ndl - ${c(i.edge)} + wobble;
        float torn = turn${o?` + (fine.g - 0.5) * 0.55`:``};
        float lit = mix(smoothstep(-0.45, 0.6, turn), smoothstep(-0.03, 0.03, torn), ${o?`0.55`:`0.35`}) * reached;
        float up = dot(N, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) * 0.5 + 0.5;
        vec3 paint = diffuseColor.rgb;
        vec3 shaded = paint * ${w(i.shade)} * mix(vec3(0.85), ${w(i.sky)} * 1.35, up);
        ${o?`shaded *= mix(0.74, 1.0, smoothstep(-0.03, 0.03, torn + 0.55)); // third glaze, deepest in the folds`:``}
        vec3 cel = mix(shaded, paint * ${w(i.sun)}, lit);
        ${o?`cel = mix(cel, dilute(paint, 0.42), 0.6 * smoothstep(0.0, 0.04, torn - 0.80) * reached); // barely painted paper in full light`:``}
        ${i.through?`cel = mix(cel, dilute(paint, 0.72) * ${w(`#ffe9b8`)}, ${c(i.through)} * smoothstep(0.0, 0.8, -ndl + 0.25) * reached);`:``}
        ${i.gloss?`{ float spot = dot(N, normalize(L + V)), at = ${c(1-i.glossSize*.2)};
          cel = mix(cel, vec3(0.93, 0.92, 0.88), smoothstep(at - 0.012, at + 0.006, spot + wobble * 0.02) * lit * ${c(i.gloss)}); }`:``}
        ${i.finish}
        float pigment = 1.0 + (water.g - 0.5) * ${e.rich?`0.70`:`0.60`} + water.b * 0.30 - 0.12;
        ${o?`pigment += (fine.g - 0.5) * 0.25 + fine.b * 0.2 + 0.17 * smoothstep(0.0, 0.03, fine.g - 0.57); // single brush touches`:``}
        ${i.hasParts?`{ // pigment gathers at the edge of every petal, leaf and fin
          float across = abs(vSurf.y * 2.0 - 1.0), px = fwidth(vSurf.y) * 2.0 + 1e-6;
          pigment += 0.55 * smoothstep(1.0 - max(0.10, 2.0 * px), 1.0, across) * (1.0 - smoothstep(0.15, 0.4, px)) * rise;
        }`:``}
        ${e.simple&&i.outlined?`pigment += 0.55 * (1.0 - smoothstep(0.1, 0.42, abs(facing))) * rise;`:``}
        cel = dilute(cel, max(pigment, 0.35));
        #ifdef USE_FOG
          cel = mix(mix(fogColor, cel, 0.16), cel, uFocus);
        #endif
        reflectedLight.directDiffuse = cel;
        reflectedLight.indirectDiffuse = vec3(0.0);`).replace(`#include <opaque_fragment>`,`#include <opaque_fragment>
        gInk = ${i.outlined?`vec4(normal.xy * 0.5 + 0.5, 0.05 + 0.95 * fract(vRand.x * 7.13 + vRand.y * 3.71), smoothstep(0.35, 1.0, rise)) * step(vPart.y, 0.05) * step(0.5, uFocus)`:`vec4(0.0)`}; // glowing parts stay unlined`)},u.userData.focus=a,u.userData.createDepthMaterial=()=>{let e=new h({side:u.side});return e.customProgramCacheKey=()=>`${n}-depth`,e.onBeforeCompile=l,e},u}var O=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;function k(e,t={}){let r=new n({side:1,depthWrite:!1,depthTest:!1,fog:!1,uniforms:{...t,uPaint:p},vertexShader:`varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`${T} varying vec3 vDir; ${d}${e}
      void main() { vec3 d = normalize(vDir); vec2 w = skyWash(d);
        gl_FragColor = vec4(dilute(sky(d), 0.9 + (w.x - 0.5) * 0.5 + w.y * 0.16), 1.0); gInk = vec4(0.0); ${O} }`}),i=new s(new l(100,48,32),r);return i.renderOrder=-1e3,i.frustumCulled=!1,i.onBeforeRender=(e,t,n)=>{i.position.copy(n.position),i.updateMatrixWorld(),i.modelViewMatrix.multiplyMatrices(n.matrixWorldInverse,i.matrixWorld)},i}var A={soft:`float a = pow(max(0.0, 1.0 - length(q)), 1.6);`,sparkle:`float a = clamp(0.07 / (abs(q.x * q.y) * 14.0 + 0.05) - 0.12, 0.0, 1.0) * smoothstep(1.0, 0.3, length(q));`,petal:`float r = vS.z * 6.283 + uTime * (0.4 + vS.y), c = cos(r), s = sin(r); q = mat2(c, s, -s, c) * q;
    q.y *= 1.5 + 0.9 * sin(uTime * (0.8 + vS.x) + vS.y * 9.0);
    float a = 1.0 - smoothstep(0.72, 0.8, length(q) + 0.25 * q.x * q.x * sign(q.x));`,bubble:`float d = length(q); float a = smoothstep(0.92, 0.86, d) * smoothstep(0.66, 0.74, d) + 0.14 * step(d, 0.8)
    + smoothstep(0.2, 0.14, length(q - vec2(-0.32, -0.34)));`};function j({count:e,extent:t,color:r,size:a,opacity:s,uTime:c,motion:l,shape:u=`soft`,twinkle:d=0,center:p=[0,0,0]}){let h=new Float32Array(e*3),g=new Float32Array(e*3);for(let n=0;n<e*3;n++)h[n]=p[n%3]+(Math.random()*2-1)*t[n%3],g[n]=Math.random();let _=new f;_.setAttribute(`position`,new o(h,3)),_.setAttribute(`aSeed`,new o(g,3));let v=new n({transparent:!0,depthWrite:!1,blending:u===`petal`||u===`bubble`?1:2,uniforms:{uTime:c,uColor:{value:new m(r)},uSize:{value:a},uOpacity:{value:s}},vertexShader:`attribute vec3 aSeed; uniform float uTime, uSize; varying float vA; varying vec3 vS;
      void main() {
        vec3 p = position, s = aSeed; float t = uTime; vS = s;
        ${l}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = uSize * (0.4 + s.x) * projectionMatrix[1][1] * 420.0 / -mv.z;
        gl_PointSize = clamp(px, 1.0, 64.0);
        vA = smoothstep(1.0, 5.0, -mv.z) * mix(1.0, pow(0.5 + 0.5 * sin(t * (0.6 + s.y) + s.z * 40.0), 3.0), ${d.toFixed(2)});
      }`,fragmentShader:`${T} uniform vec3 uColor; uniform float uOpacity, uTime; varying float vA; varying vec3 vS;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        ${A[u]}
        gl_FragColor = vec4(uColor, min(1.0, uOpacity * vA * a));
        gInk = vec4(0.0);
        ${O}
      }`}),y=new i(_,v);return y.frustumCulled=!1,y}function M(e){let t=new Set,n=e=>{e&&!t.has(e)&&(t.add(e),e.dispose())};e.traverse(e=>{n(e.geometry);for(let t of[e.material,e.customDepthMaterial].flat())if(t){for(let e of Object.values(t))e?.isTexture&&n(e);n(t)}e.isInstancedMesh&&e.dispose(),e.isLight&&e.dispose?.()}),e.clear()}export{T as a,D as c,M as i,S as l,j as n,E as o,k as r,w as s,O as t};