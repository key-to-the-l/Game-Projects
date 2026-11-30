// 材质库：34 种关卡材质 + “烘焙光”着色器补丁（方向光照贴图思路：每顶点存光色 + 主光方向，逐像素做法线贴图与高光）
import * as THREE from 'three';
import { makeTex } from './textures.js';

// 每种材质：贴图种类、底色、平铺尺寸（米）、粗糙 / 金属倍率
export const MATDEF = {
  conc: { k: 'conc', c: 0xb9b5aa, s: 4 },
  concD: { k: 'conc', c: 0x77757a, s: 4, r: 0.92 },
  plaster: { k: 'plaster', c: 0xd6c8ae, s: 4 },
  tile: { k: 'tile', c: 0xb9ab92, s: 2, env: 1.4 },
  plate: { k: 'plate', c: 0x9aa2aa, s: 1.5 },
  grate: { k: 'grate', c: 0x939ba3, s: 1 },
  trim: { k: 'panel', c: 0x6f685c, s: 2 },
  hazard: { k: 'hazard', c: 0xffffff, s: 1.5 },
  steel: { k: 'panel', c: 0x858d96, s: 2.5 },
  rail: { k: 'panel', c: 0x4c545c, s: 1.3 },
  brick: { k: 'brick', c: 0x9c8a7c, s: 1.8 },
  rockfloor: { k: 'rock', c: 0x8d8780, s: 5, env: 1.3 },
  slag: { k: 'rock', c: 0x6a4a3c, s: 3, e: 0x401000, ei: 0.5 },
  books: { k: 'books', c: 0xffffff, s: 2, tintMix: 0.35 },
  machine: { k: 'panel', c: 0xa2aab2, s: 2 },
  hot: { k: 'rock', c: 0x2a1408, s: 1.3, e: 0xff5a14, ei: 4.6, em: true },
  panel: { k: 'panel', c: 0x8f9aa2, s: 2 },
  screen: { k: null, c: 0x05100c, e: 0x40ffb8, ei: 1.6, rough: 0.2 },
  ingot: { k: 'panel', c: 0x8c7446, s: 0.9, m: 1.0, env: 1.6 },
  belt: { k: 'belt', c: 0xffffff, s: 1 },
  paint: { k: 'paint', c: 0xffffff, s: 2 },
  rust: { k: 'rust', c: 0xc8a894, s: 2 },
  crate: { k: 'wood', c: 0xd8c8a8, s: 1.3 },
  roof: { k: 'rooftile', c: 0x8c7a70, s: 2.5 },
  wood: { k: 'wood', c: 0x8c6a48, s: 2 },
  cloth: { k: 'cloth', c: 0xb84a36, s: 1.5 },
  pave: { k: 'brick', c: 0x8e8e8a, s: 3.2, r: 0.85 },
  basin: { k: 'conc', c: 0x5c6c74, s: 4, r: 0.4, env: 1.5 },
  woodfloor: { k: 'wood', c: 0xa88660, s: 3, r: 0.6 },
  shutter: { k: 'corr', c: 0x8a9096, s: 1.5, rot: true },
  soil: { k: 'soil', c: 0xffffff, s: 3 },
  planter: { k: 'conc', c: 0x8c8272, s: 2 },
  cont: { k: 'corr', c: 0xffffff, s: 2.4 },
};
export const MAT_SCALE = Object.fromEntries(Object.entries(MATDEF).map(([k, v]) => [k, v.s || 2]));

export const shared = {
  uSky: { value: 1 }, uSkyCol: { value: new THREE.Color(1.0, 0.9, 0.72) }, uTime: { value: 0 },
  uPulse: { value: new THREE.Vector4(0, 0, 0, -100) }, // xyz 中心, w 起始时间（叩壁声呐）
  // 可读性补光（只影响画面，不参与任何玩法判定）：天顶 / 地面两色的环境光 + 以镜头为中心、随距离衰减的“夜视”补光
  uAmbS: { value: new THREE.Color(0.105, 0.14, 0.2) }, uAmbG: { value: new THREE.Color(0.05, 0.052, 0.056) },
  uFill: { value: new THREE.Vector4(0.15, 0.17, 0.205, 1 / 100) },
};

const NOISE = /* glsl */ [
  'float bkH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
  'float bkN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(bkH(i), bkH(i + vec2(1.0, 0.0)), f.x), mix(bkH(i + vec2(0.0, 1.0)), bkH(i + vec2(1.0, 1.0)), f.x), f.y); }',
].join('\n');

// baked=true：读顶点属性；否则读 uniform（动态物体的“光探针”）
export function patchLit(mat, baked, opt = {}) {
  const probe = baked ? null : { uPL: { value: new THREE.Color(0, 0, 0) }, uPD: { value: new THREE.Vector3(0, 1, 0) } };
  if (probe) mat.userData.probe = probe;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSky = shared.uSky; sh.uniforms.uSkyCol = shared.uSkyCol; sh.uniforms.uTime = shared.uTime; sh.uniforms.uPulse = shared.uPulse;
    sh.uniforms.uAmbS = shared.uAmbS; sh.uniforms.uAmbG = shared.uAmbG; sh.uniforms.uFill = shared.uFill;
    if (probe) { sh.uniforms.uPL = probe.uPL; sh.uniforms.uPD = probe.uPD; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + (baked ? 'attribute vec4 aBL; attribute vec3 aBD; attribute float aAO; varying vec4 vBL; varying vec3 vBD; varying float vAO;' : '') + (opt.inst ? '\nattribute vec3 aIL; varying vec3 vIL;' : '') + '\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (baked ? 'vBL = aBL; vBD = aBD; vAO = aAO;' : '') + (opt.inst ? '\nvIL = aIL;' : '') + '\nvec4 bkWp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nbkWp = instanceMatrix * bkWp;\n#endif\nvWP = (modelMatrix * bkWp).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + (baked ? 'varying vec4 vBL; varying vec3 vBD; varying float vAO;' : 'uniform vec3 uPL; uniform vec3 uPD;') + (opt.inst ? '\nvarying vec3 vIL;' : '') + '\nvarying vec3 vWP; uniform float uSky; uniform vec3 uSkyCol; uniform float uTime; uniform vec4 uPulse; uniform vec3 uAmbS; uniform vec3 uAmbG; uniform vec4 uFill;\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (baked && opt.macro !== false ? [
        '{ vec2 mp = vWP.xz + vWP.y * vec2(0.37, 0.61);',
        '  float mv = bkN(mp * 0.19) * 0.55 + bkN(mp * 0.83) * 0.3 + bkN(mp * 3.1) * 0.15;',
        '  diffuseColor.rgb *= 0.9 + mv * 0.2; }',
      ].join('\n') : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (baked && opt.macro !== false ? '{ vec2 mp2 = vWP.xz + vWP.y * vec2(0.37, 0.61); roughnessFactor = clamp(roughnessFactor * (0.86 + bkN(mp2 * 0.45 + 7.3) * 0.28), 0.04, 1.0); }' : ''))
      .replace('#include <lights_fragment_end>', [
        '{',
        '  vec3 bkNw = inverseTransformDirection(normal, viewMatrix);',
        '  vec3 bkGw = inverseTransformDirection(nonPerturbedNormal, viewMatrix);',
        baked ? '  vec3 bkL = max(vBL.rgb, vec3(0.0)); vec3 bkDs = vBD; vec3 bkS = uSkyCol * (max(vBL.a, 0.0) * uSky);' : (opt.inst ? '  vec3 bkL = vIL; vec3 bkDs = uPD; vec3 bkS = vec3(0.0);' : '  vec3 bkL = uPL; vec3 bkDs = uPD; vec3 bkS = vec3(0.0);'),
        '  float bkLen = length(bkDs);',
        '  vec3 bkD = bkLen > 1e-5 ? bkDs / bkLen : bkGw;',
        '  float bkGl = max(dot(bkGw, bkD), 0.0), bkNl = max(dot(bkNw, bkD), 0.0);',
        baked ? '  float bkK = mix(1.0, clamp((bkNl + 0.3) / (bkGl + 0.3), 0.0, 2.2), 0.85);' : '  float bkK = 0.35 + 0.65 * (bkNl * 0.8 + 0.2 * (dot(bkNw, bkD) * 0.5 + 0.5)) * 1.6;',
        '  float bkAO = ' + (baked ? 'clamp(vAO, 0.0, 1.0)' : '1.0') + ';',
        '  vec3 bkC = cameraPosition - vWP; float bkCd = length(bkC);',
        '  vec3 bkA = mix(uAmbG, uAmbS, bkNw.y * 0.5 + 0.5) * mix(vec3(0.74, 1.0, 0.95), vec3(1.0), smoothstep(-2.6, -1.2, vWP.y));',
        '  bkA += uFill.rgb * (0.42 + 0.58 * max(dot(bkNw, bkC / max(bkCd, 1e-3)), 0.0)) / (1.0 + bkCd * bkCd * uFill.w);',
        '  bkA *= bkAO * bkAO' + (baked ? '' : ' * 0.62') + ';',
        '  vec3 bkI = (bkL * bkK + bkS) * mix(1.0, bkAO, 0.4) + bkA;',
        '  irradiance += bkI;',
        '  vec3 bkDv = normalize((viewMatrix * vec4(bkD, 0.0)).xyz);',
        '  reflectedLight.directSpecular += (bkL + bkS * 0.5) * bkNl * BRDF_GGX(bkDv, geometryViewDir, geometryNormal, material) * 2.2;',
        '  #if defined( RE_IndirectSpecular )',
        '  vec3 bkE = min(bkI * 1.3 + vec3(0.004), vec3(2.0));',
        '  radiance *= bkE; iblIrradiance *= bkE;',
        '  #endif',
        '}',
        '#include <lights_fragment_end>',
      ].join('\n'))
      .replace('#include <opaque_fragment>', [
        '{ float pd = distance(vWP, uPulse.xyz), pt = (uTime - uPulse.w) * 26.0;',
        '  float fadeP = smoothstep(48.0, 18.0, pt) * step(0.0, pt);',
        '  float ring = smoothstep(0.42, 0.0, abs(pd - pt)) * 0.9 + 0.018 * smoothstep(6.0, 0.0, pt - pd) * step(pd, pt) + 0.035 * smoothstep(0.06, 0.0, abs(fract(pd * 0.5) - 0.5) - 0.44) * smoothstep(9.0, 0.0, pt - pd) * step(pd, pt);',
        '  outgoingLight += vec3(0.2, 0.85, 1.0) * ring * fadeP * 0.5; }',
        '#include <opaque_fragment>',
      ].join('\n'));
  };
  mat.customProgramCacheKey = () => 'lit' + (baked ? 'B' : 'P') + (opt.macro === false ? '0' : '1') + (opt.inst ? 'I' : '');
  return mat;
}

let ENV = null;
export function setEnv(t) { ENV = t; }
export function buildMaterials(aniso = 8, texSize = 512) {
  const out = {};
  for (const [name, d] of Object.entries(MATDEF)) {
    const p = { color: d.c, roughness: d.r === undefined ? 1 : d.r, metalness: d.m === undefined ? 1 : d.m, vertexColors: true, envMap: ENV, envMapIntensity: (d.env || 1) };
    if (d.k) {
      const t = makeTex(d.k, texSize, 2.2, aniso);
      let map = t.map, nm = t.normalMap, orm = t.ormMap;
      if (d.rot) { map = map.clone(); nm = nm.clone(); orm = orm.clone(); for (const x of [map, nm, orm]) { x.rotation = Math.PI / 2; x.needsUpdate = true; } }
      p.map = map; p.normalMap = nm; p.roughnessMap = orm; p.metalnessMap = orm;
      p.normalScale = new THREE.Vector2(1, 1);
    } else { p.roughness = d.rough || 0.5; p.metalness = 0; }
    if (d.e) { p.emissive = d.e; p.emissiveIntensity = d.ei; if (d.em && p.map) p.emissiveMap = p.map; }
    const m = new THREE.MeshStandardMaterial(p);
    m.name = name;
    out[name] = patchLit(m, true, { macro: !d.e || name === 'slag' });
  }
  return out;
}

// 动态物体材质（角色、怪物、道具、枪）：受“光探针”照明
export function probeMat(params, opt) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ envMap: ENV, envMapIntensity: 1 }, params));
  return patchLit(m, false, opt || {});
}
