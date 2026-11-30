// 关卡的可视部分：烘焙网格、玻璃、灯具与光晕、招牌、水面、烛阴之目、装饰
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { LevelBake, hexLin } from './bake.js';
import { buildMaterials, MAT_SCALE, probeMat, shared } from './materials.js';
import { canvasTex, makeTex } from './textures.js';
import { EYE, ZONE_BY_ID } from '../world/level.js';
import { RNG } from '../core/util.js';

const FONT_K = '"KaiTi","STKaiti","楷体","Kaiti SC","Microsoft YaHei","PingFang SC",serif';
const FONT_H = '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';

export class LevelView {
  constructor(L, world, scene, Q) {
    this.L = L; this.world = world; this.scene = scene; this.Q = Q;
    this.group = new THREE.Group(); scene.add(this.group);
    this.volumes = []; // 体积光：斜切的柱体
    this.rng = new RNG(77);
  }

  async build(progress) {
    const { L, world, Q } = this;
    progress(0.02, '铸造材质');
    await tick();
    this.mats = buildMaterials(Q.aniso, Q.tex);
    progress(0.3, '浇筑井壁');
    await tick();
    const bake = this.bake = new LevelBake(L, world, MAT_SCALE, { cell: Q.cell });
    progress(0.4, '点灯');
    await tick();
    for (const p of bake.bakeSteps(60000)) { progress(0.4 + p * 0.3, '点灯'); await tick(); }
    // —— 主网格 ——
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(bake.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(bake.nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(bake.uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(bake.col, 3));
    this.aBL = new THREE.BufferAttribute(bake.light, 4); this.aBL.setUsage(THREE.DynamicDrawUsage);
    this.aBD = new THREE.BufferAttribute(bake.ldir, 3); this.aBD.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aBL', this.aBL); g.setAttribute('aBD', this.aBD); g.setAttribute('aAO', new THREE.BufferAttribute(bake.ao, 1));
    let total = 0; for (const [, arr] of bake.groups) total += arr.length;
    const index = new Uint32Array(total); const matList = []; let off = 0;
    for (const [name, arr] of bake.groups) {
      index.set(arr, off); g.addGroup(off, arr.length, matList.length);
      matList.push(this.mats[name] || this.mats.conc); off += arr.length;
    }
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeBoundingSphere();
    const mesh = this.mesh = new THREE.Mesh(g, matList);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    progress(0.72, '装灯具');
    await tick();
    this.buildGlass(); this.buildDoors(); this.buildLamps(); this.buildSigns();
    progress(0.8, '引水');
    await tick();
    this.buildWater(); this.buildEye(); this.buildDecor();
    progress(0.9, '收尾');
    await tick();
  }

  buildGlass() {
    const geo = new THREE.BoxGeometry(1, 1, 1), list = this.L.solids.filter((s) => s.mat === 'glass' && s.vis);
    const mat = new THREE.MeshStandardMaterial({ color: 0x9fd0d8, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 0.6 });
    const im = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    list.forEach((s, i) => { q.setFromAxisAngle(up, s.yaw); m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(s.hx * 2, s.hy * 2, s.hz * 2)); im.setMatrixAt(i, m); });
    im.frustumCulled = false; im.renderOrder = 5;
    this.group.add(im);
  }

  buildDoors() {
    this.doorMesh = {};
    const t = makeTex('corr', this.Q.tex, 2.2, this.Q.aniso);
    for (const s of this.L.solids) {
      if (!s.door) continue;
      const map = t.map.clone(); map.rotation = Math.PI / 2; map.repeat.set(2, 2); map.needsUpdate = true;
      const nm = t.normalMap.clone(); nm.rotation = Math.PI / 2; nm.repeat.set(2, 2); nm.needsUpdate = true;
      const mat = probeMat({ color: 0x8a9096, map, normalMap: nm, roughness: 0.55, metalness: 0.7 });
      const me = new THREE.Mesh(new THREE.BoxGeometry(s.hx * 2, s.hy * 2, s.hz * 2), mat);
      me.position.set(s.x, s.y, s.z); me.castShadow = true; me.receiveShadow = true;
      me.userData.baseY = s.y; me.userData.h = s.hy * 2; me.userData.solid = s;
      this.group.add(me); (this.doorMesh[s.door] = this.doorMesh[s.door] || []).push(me);
    }
  }

  buildLamps() {
    const L = this.L, n = L.lamps.length;
    // 灯泡（自发光、不受光照）：按形状分 4 组实例
    const shapes = {
      ceil: new THREE.CylinderGeometry(0.2, 0.26, 0.09, 12), wall: new THREE.BoxGeometry(0.34, 0.2, 0.34), strip: new THREE.BoxGeometry(1.7, 0.07, 0.13),
      red: new THREE.SphereGeometry(0.11, 10, 8), lantern: new THREE.SphereGeometry(0.3, 12, 10), green: new THREE.ConeGeometry(0.32, 0.26, 12, 1, true),
    };
    shapes.lantern.scale(1, 1.25, 1);
    this.bulbs = {}; this.lampSlot = new Array(n);
    const m = new THREE.Matrix4();
    const housings = [];
    for (const kind of Object.keys(shapes)) {
      const ids = []; L.lamps.forEach((l, i) => { if (l.kind === kind) ids.push(i); });
      if (!ids.length) continue;
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: kind === 'green' ? THREE.DoubleSide : THREE.FrontSide, fog: true });
      const im = new THREE.InstancedMesh(shapes[kind], mat, ids.length);
      ids.forEach((li, k) => {
        const l = L.lamps[li];
        m.makeTranslation(l.x, l.y, l.z);
        if (kind === 'strip' && Math.abs(l.z) > Math.abs(l.x)) m.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
        im.setMatrixAt(k, m); im.setColorAt(k, new THREE.Color(0, 0, 0));
        this.lampSlot[li] = { im, k };
        if (kind === 'ceil') housings.push([l.x, l.y + 0.16, l.z, 0.32, 0.22, 0.32]);
        if (kind === 'green') housings.push([l.x, l.y + 0.2, l.z, 0.1, 0.14, 0.1]);
        if (kind === 'lantern') { housings.push([l.x, l.y + 0.4, l.z, 0.2, 0.06, 0.2]); housings.push([l.x, l.y - 0.4, l.z, 0.16, 0.06, 0.16]); }
        if (kind === 'red') housings.push([l.x, l.y + 0.14, l.z, 0.16, 0.1, 0.16]);
        if (l.hang || kind === 'ceil' && l.y < 9) housings.push([l.x, l.y + 0.9, l.z, 0.03, 1.3, 0.03]);
      });
      im.frustumCulled = false; this.group.add(im); this.bulbs[kind] = im;
    }
    const hm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6, metalness: 0.6 }), housings.length);
    housings.forEach((h, i) => { m.makeScale(h[3], h[4], h[5]).setPosition(h[0], h[1], h[2]); hm.setMatrixAt(i, m); });
    hm.frustumCulled = false; this.group.add(hm);
    // 光晕点精灵
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    L.lamps.forEach((l, i) => { pos[i * 3] = l.x; pos[i * 3 + 1] = l.y - (l.kind === 'ceil' ? 0.08 : 0); pos[i * 3 + 2] = l.z; size[i] = l.sky ? 0 : l.kind === 'furnace' ? 0 : l.kind === 'bio' ? 1.4 : l.kind === 'red' ? 1.5 : l.kind === 'lantern' ? 2.6 : 2.2; });
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.glowCol = new THREE.BufferAttribute(col, 3); this.glowCol.setUsage(THREE.DynamicDrawUsage);
    pg.setAttribute('aCol', this.glowCol); pg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.glowMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 aCol; attribute float aSize; varying vec3 vC; uniform float uScale; void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aSize * uScale / max(-mv.z, 0.5), 230.0); }',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 3.2); gl_FragColor = vec4(vC * a, 1.0); }',
    });
    const pts = new THREE.Points(pg, this.glowMat); pts.frustumCulled = false; pts.renderOrder = 8; this.group.add(pts);
    this.lampLin = L.lamps.map((l) => hexLin(l.vcolor || l.color));
    this._c = new THREE.Color();
    this.bulbDirty = new Set();
  }

  // lvl: 0..1（由灯光系统调用）
  setLamp(i, lvl) {
    if (Math.abs(this.bake.level[i] - lvl) < 1e-4) return;
    this.bake.setLamp(i, lvl);
    const c = this.lampLin[i], l = this.L.lamps[i];
    const gk = (l.kind === 'bio' ? 0.34 : l.kind === 'red' ? 0.4 : 0.2) * lvl;
    this.glowCol.array[i * 3] = c[0] * gk; this.glowCol.array[i * 3 + 1] = c[1] * gk; this.glowCol.array[i * 3 + 2] = c[2] * gk;
    this.glowCol.needsUpdate = true;
    const sl = this.lampSlot[i];
    if (sl) { const k = 0.03 + lvl * (l.kind === 'green' ? 1.0 : l.kind === 'strip' ? 1.7 : 2.2); sl.im.setColorAt(sl.k, this._c.setRGB(c[0] * k + 0.01, c[1] * k + 0.01, c[2] * k + 0.01)); this.bulbDirty.add(sl.im); }
  }
  flush() {
    if (this.bake.dirty) { this.aBL.needsUpdate = true; this.aBD.needsUpdate = true; this.bake.dirty = false; }
    if (this.bulbDirty.size) { for (const im of this.bulbDirty) im.instanceColor.needsUpdate = true; this.bulbDirty.clear(); }
  }

  buildSigns() {
    this.signs = [];
    const dirYaw = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
    for (const s of this.L.signs) {
      const style = s.style || 'gate';
      const pw = 512, ph = Math.max(64, Math.round((512 * s.h) / s.w));
      const tex = canvasTex(pw, ph, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        const txt = s.text;
        if (style === 'warn') {
          g.fillStyle = '#16130c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8b030'; g.lineWidth = h * 0.06; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
          g.fillStyle = '#f2bc38'; g.textAlign = 'center'; g.textBaseline = 'middle';
          const fs = s.sub ? h * 0.44 : h * 0.56; g.font = '700 ' + fs + 'px ' + FONT_H; g.fillText(txt, w / 2, s.sub ? h * 0.36 : h * 0.52, w * 0.9);
          if (s.sub) { g.font = '500 ' + h * 0.22 + 'px ' + FONT_H; g.fillStyle = '#c89a30'; g.fillText(s.sub, w / 2, h * 0.76, w * 0.9); }
        } else if (style === 'shop') {
          g.fillStyle = '#1a0d08'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8742a'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
          g.fillStyle = '#ffcf7a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + h * 0.66 + 'px ' + FONT_K; g.shadowColor = '#ff8a2a'; g.shadowBlur = h * 0.18; g.fillText(txt, w / 2, h * 0.54, w * 0.9);
        } else if (style === 'big') {
          g.fillStyle = 'rgba(12,12,14,0.85)'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#e8e2d0'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = '700 ' + (s.sub ? h * 0.52 : h * 0.72) + 'px ' + FONT_K; g.fillText(txt, w / 2, s.sub ? h * 0.38 : h * 0.54, w * 0.92);
          if (s.sub) { g.font = '500 ' + h * 0.2 + 'px ' + FONT_H; g.fillStyle = '#e0b050'; g.fillText(s.sub, w / 2, h * 0.8, w * 0.9); }
        } else {
          g.fillStyle = 'rgba(8,8,10,0.9)'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a040'; g.fillRect(0, 0, w, h * 0.035); g.fillRect(0, h * 0.965, w, h * 0.035);
          g.fillStyle = '#ffe2a0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ffb040'; g.shadowBlur = h * 0.12;
          g.font = '700 ' + (s.sub ? h * 0.5 : h * 0.6) + 'px ' + FONT_K; g.fillText(txt, w / 2, s.sub ? h * 0.4 : h * 0.54, w * 0.9);
          if (s.sub) { g.shadowBlur = 0; g.font = '600 ' + h * 0.17 + 'px ' + FONT_H; g.fillStyle = '#c8a860'; g.fillText(s.sub, w / 2, h * 0.8, w * 0.9); }
        }
      });
      const bright = style === 'shop' ? 1.45 : style === 'gate' ? 1.3 : style === 'warn' ? 1.0 : 0.75;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: style === 'big', color: new THREE.Color(bright, bright, bright) });
      const me = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat);
      me.position.set(s.x, s.y, s.z); me.rotation.y = dirYaw[s.dir] || 0;
      me.userData.zone = s.zone; me.userData.bright = bright;
      this.group.add(me); this.signs.push(me);
    }
  }

  buildWater() {
    this.waters = [];
    const nt = makeTex('rock', 256, 3.0, 4).normalMap;
    for (const w of this.L.water) {
      const sx = w.x1 - w.x0, sz = w.z1 - w.z0, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
      const geo = new THREE.PlaneGeometry(sx, sz);
      let me;
      if (w.kind === 'water' && this.Q.reflect) {
        me = new Reflector(geo, { textureWidth: this.Q.reflect, textureHeight: this.Q.reflect, clipBias: 0.003, shader: {
          uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNormal: { value: null }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uFogColor: { value: new THREE.Color(0) }, uFogDensity: { value: 0.01 } },
          vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: [
            'uniform sampler2D tDiffuse; uniform sampler2D tNormal; uniform float uTime; uniform vec3 uCam; uniform vec3 uFogColor; uniform float uFogDensity; varying vec4 vUv; varying vec3 vW;',
            'void main(){ vec2 p = vW.xz;',
            '  vec3 n1 = texture2D(tNormal, p * 0.09 + vec2(uTime * 0.011, uTime * 0.007)).xyz * 2.0 - 1.0;',
            '  vec3 n2 = texture2D(tNormal, p * 0.21 - vec2(uTime * 0.009, -uTime * 0.013)).xyz * 2.0 - 1.0;',
            '  vec2 dn = (n1.xy + n2.xy) * 0.5; vec3 V = uCam - vW; float d = length(V); V /= d;',
            '  vec2 uv = vUv.xy / vUv.w + dn * 0.03 / (1.0 + d * 0.04);',
            '  vec3 refl = texture2D(tDiffuse, uv).rgb;',
            '  float fres = 0.05 + 0.95 * pow(1.0 - max(V.y, 0.0), 4.0);',
            '  vec3 c = mix(vec3(0.002, 0.008, 0.01), refl, clamp(fres + 0.3, 0.0, 1.0)) ;',
            '  float f = 1.0 - exp(-uFogDensity * uFogDensity * d * d); c = mix(c, uFogColor, f);',
            '  gl_FragColor = vec4(c, 1.0); }',
          ].join('\n') } });
        me.material.uniforms.tNormal.value = nt; me.userData.reflector = true;
      } else if (w.kind === 'tears') {
        me = new THREE.Mesh(geo, new THREE.ShaderMaterial({
          uniforms: { uTime: shared.uTime, uSky: shared.uSky }, fog: false,
          vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: [
            'varying vec2 vP; uniform float uTime; uniform float uSky;',
            'float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
            'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }',
            'float fb(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*n(p); p = p*2.03 + 11.0; a *= 0.5; } return s; }',
            'void main(){ vec2 p = vP * 0.35; float t = uTime * 0.07;',
            '  float a = fb(p + vec2(t, -t) + fb(p * 1.7 - t) * 1.4);',
            '  float v = smoothstep(0.35, 0.8, a); float veins = pow(1.0 - abs(a - 0.5) * 2.0, 6.0);',
            '  vec3 c = mix(vec3(0.5, 0.16, 0.02), vec3(1.6, 1.05, 0.42), v) + vec3(2.4, 1.9, 1.0) * veins * 0.8;',
            '  float edge = smoothstep(8.0, 6.2, max(abs(vP.x), abs(vP.y)));',
            '  gl_FragColor = vec4(c * (0.55 + 0.25 * sin(uTime * 0.8) * 0.3 + uSky * 0.25) * mix(0.3, 1.0, edge), 1.0); }',
          ].join('\n'),
        }));
      } else {
        me = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.85, normalMap: nt, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 1.2 }));
        me.material.normalMap.repeat.set(sx / 6, sz / 6);
      }
      me.rotation.x = -Math.PI / 2; me.position.set(cx, w.y, cz);
      me.userData.w = w;
      this.group.add(me); this.waters.push(me);
    }
  }

  // 烛阴之目：井顶的虹膜 + 平行“天光” + 体积光柱
  buildEye() {
    const scene = this.scene;
    // 井盖（挡住天光，只留圆形瞳孔）
    const cap = new THREE.Shape(); cap.moveTo(-30, -30); cap.lineTo(30, -30); cap.lineTo(30, 30); cap.lineTo(-30, 30); cap.closePath();
    const hole = new THREE.Path(); hole.absarc(0, 0, EYE.r, 0, Math.PI * 2, true); cap.holes.push(hole);
    const capGeo = new THREE.ExtrudeGeometry(cap, { depth: 1.5, bevelEnabled: false, curveSegments: 48 });
    capGeo.rotateX(Math.PI / 2); capGeo.translate(EYE.cx, EYE.y + 1.5, EYE.cz);
    const capMesh = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.8, metalness: 0.3 }));
    capMesh.castShadow = true; this.group.add(capMesh);
    // 虹膜盘
    this.irisMat = new THREE.ShaderMaterial({
      uniforms: { uOpen: { value: 1 }, uTime: shared.uTime }, fog: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'varying vec2 vP; uniform float uOpen; uniform float uTime;',
        'void main(){ float r = length(vP) / 16.0; float a = atan(vP.y, vP.x) + (1.0 - uOpen) * 1.1;',
        '  float N = 12.0, seg = 6.2831853 / N; float la = mod(a, seg) - seg * 0.5;',
        '  float ap = uOpen * 0.98 + 0.004; float poly = r * cos(la) / cos(seg * 0.5);',
        '  float inside = smoothstep(ap + 0.012, ap - 0.012, poly);',
        '  float blade = abs(la) / (seg * 0.5);',
        '  vec3 sky = mix(vec3(5.2, 4.2, 2.7), vec3(3.2, 2.3, 1.2), smoothstep(0.0, 1.0, r / max(ap, 0.05)));',
        '  vec3 bl = vec3(0.035, 0.03, 0.03) * (0.6 + 0.4 * blade) + vec3(0.9, 0.5, 0.12) * pow(1.0 - blade, 24.0) * 0.5 * (0.3 + uOpen);',
        '  float rim = smoothstep(0.05, 0.0, abs(poly - ap)) * (0.2 + uOpen * 2.5);',
        '  vec3 c = mix(bl, sky, inside) + vec3(2.0, 1.3, 0.5) * rim * (1.0 - inside);',
        '  if (r > 1.0) discard;',
        '  gl_FragColor = vec4(c, 1.0); }',
      ].join('\n'),
    });
    const iris = new THREE.Mesh(new THREE.CircleGeometry(EYE.r, 64), this.irisMat);
    iris.rotation.x = Math.PI / 2; iris.position.set(EYE.cx, EYE.y + 0.7, EYE.cz); this.group.add(iris);
    // 平行光（带阴影）：整座城共用一张阴影图
    const sun = this.sun = new THREE.DirectionalLight(0xffe2b0, 0);
    sun.position.set(-EYE.dir.x * 70, -EYE.dir.y * 70, -EYE.dir.z * 70); sun.target.position.set(0, 0, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(this.Q.sunShadow, this.Q.sunShadow);
    const sc = sun.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 10; sc.far = 110;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
    scene.add(sun); scene.add(sun.target);
    // 体积光柱登记（斜切柱体：顶面矩形 + 顶 / 底高度；圆形用 r 表示）
    const d = EYE.dir;
    this.volumes.push({ cx: EYE.cx, cz: EYE.cz, hx: EYE.r, hz: EYE.r, y1: EYE.y, y0: -0.02, round: 1, k: 1.0 });
    this.volumes.push({ cx: EYE.cx + (d.x / -d.y) * EYE.y, cz: EYE.cz + (d.z / -d.y) * EYE.y, hx: 11, hz: 11, y1: 0, y0: -6, round: 0, k: 0.8 });
    for (const s of this.L.skylights) this.volumes.push({ cx: (s.x0 + s.x1) / 2, cz: (s.z0 + s.z1) / 2, hx: (s.x1 - s.x0) / 2, hz: (s.z1 - s.z0) / 2, y1: s.y + 1, y0: s.yFloor, round: 0, k: 1.0 });
  }

  buildDecor() {
    const L = this.L, grp = this.group, rng = this.rng;
    // 电缆
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.7 });
    for (const c of L.cables) {
      const pts = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(c.a[0] + (c.b[0] - c.a[0]) * t, c.a[1] + (c.b[1] - c.a[1]) * t - Math.sin(t * Math.PI) * c.sag, c.a[2] + (c.b[2] - c.a[2]) * t)); }
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.03, 4), cableMat));
    }
    // 风扇
    this.fans = [];
    for (const f of L.fans) {
      const g = new THREE.Group();
      const mat = probeMat({ color: 0x3a3f46, roughness: 0.5, metalness: 0.8 });
      for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(f.r * 0.92, 0.06, f.r * 0.3), mat); b.position.x = f.r * 0.5; const piv = new THREE.Group(); piv.rotation.y = (i / 5) * Math.PI * 2; b.rotation.x = 0.35; piv.add(b); g.add(piv); }
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(f.r * 0.14, f.r * 0.14, 0.3, 16), mat));
      g.position.set(f.x, f.y + 0.4, f.z); grp.add(g); this.fans.push(g); g.userData.mat = mat;
    }
    // 植物：夜昙树 / 花床 / 母树 / 菌丛 —— 枝干用深色，花用自发光点
    const fl = [], flc = [], fls = [];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x0b1a14, roughness: 0.8, flatShading: true });
    const addFlower = (x, y, z, s, c) => { fl.push(x, y, z); flc.push(c[0], c[1], c[2]); fls.push(s); };
    const TEAL = [0.25, 1.0, 0.8], PINK = [1.0, 0.5, 0.9], GOLD = [1.0, 0.8, 0.35], VIO = [0.6, 0.4, 1.0];
    for (const p of L.plants) {
      if (p.kind === 'tree' || p.kind === 'mother') {
        const big = p.kind === 'mother', H = big ? 4.3 : 3.0 * p.s, R = big ? 0.55 : 0.16 * p.s;
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R, H, 7), trunkMat); tr.position.set(p.x, p.y + H / 2, p.z); tr.castShadow = true; grp.add(tr);
        const nb = big ? 11 : 5;
        for (let i = 0; i < nb; i++) {
          const a = rng.range(0, 6.28), len = (big ? 3.4 : 1.5 * p.s) * rng.range(0.6, 1), by = p.y + H * rng.range(0.6, 0.98);
          const br = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.12, R * 0.3, len, 5), trunkMat);
          const ex = Math.cos(a) * len * 0.45, ez = Math.sin(a) * len * 0.45;
          br.position.set(p.x + ex, by + len * 0.2, p.z + ez); br.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05); grp.add(br);
          const lf = new THREE.Mesh(new THREE.IcosahedronGeometry((big ? 1.0 : 0.6) * rng.range(0.7, 1.2), 0), leafMat); lf.position.set(p.x + ex * 2, by + len * 0.42, p.z + ez * 2); lf.rotation.set(rng.range(0, 3), rng.range(0, 3), 0); lf.scale.y = 0.6; grp.add(lf);
          for (let k = 0; k < (big ? 9 : 6); k++) addFlower(p.x + ex * 2 + rng.range(-1, 1) * (big ? 1.2 : 0.7), by + len * 0.4 + rng.range(-0.5, 0.5), p.z + ez * 2 + rng.range(-1, 1) * (big ? 1.2 : 0.7), rng.range(0.14, 0.34), rng.chance(0.8) ? TEAL : PINK);
        }
      } else if (p.kind === 'bed') {
        for (let k = 0; k < 14; k++) addFlower(p.x + rng.range(-1.2, 1.2), p.y + rng.range(0.1, 0.5), p.z + rng.range(-0.5, 0.5), rng.range(0.1, 0.24), rng.chance(0.6) ? TEAL : rng.chance(0.5) ? PINK : GOLD);
        for (let k = 0; k < 4; k++) { const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(rng.range(0.25, 0.45), 0), leafMat); lf.position.set(p.x + rng.range(-1.1, 1.1), p.y + 0.15, p.z + rng.range(-0.4, 0.4)); lf.scale.y = 0.6; grp.add(lf); }
      } else if (p.kind === 'fungus') {
        for (let k = 0; k < 7; k++) {
          const a = rng.range(0, 6.28), d = rng.range(0.1, 0.9), h = rng.range(0.15, 0.6);
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, h, 5), trunkMat); st.position.set(p.x + Math.cos(a) * d, p.y + h / 2, p.z + Math.sin(a) * d); grp.add(st);
          addFlower(p.x + Math.cos(a) * d, p.y + h + 0.03, p.z + Math.sin(a) * d, rng.range(0.16, 0.3), rng.chance(0.7) ? TEAL : VIO);
        }
      }
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fl, 3)); fg.setAttribute('aCol', new THREE.Float32BufferAttribute(flc, 3)); fg.setAttribute('aSize', new THREE.Float32BufferAttribute(fls, 1));
    this.flowerMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 }, uTime: shared.uTime, uSky: shared.uSky }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 aCol; attribute float aSize; varying vec3 vC; uniform float uScale; uniform float uTime; uniform float uSky; void main(){ float tw = 0.75 + 0.25 * sin(uTime * 1.7 + position.x * 3.1 + position.z * 2.3); vC = aCol * tw * (1.25 - uSky * 0.7); vec4 mv = modelViewMatrix * vec4(position + vec3(0.0, sin(uTime * 0.9 + position.x) * 0.02, 0.0), 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aSize * uScale / max(-mv.z, 0.4), 160.0); }',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 1.6); float core = smoothstep(0.35, 0.0, d); gl_FragColor = vec4(vC * (a * 0.8 + core * 2.2), 1.0); }',
    });
    const fp = new THREE.Points(fg, this.flowerMat); fp.frustumCulled = false; fp.renderOrder = 7; grp.add(fp);
  }

  update(dt, t, eye, camPos, viewH, fov) {
    shared.uTime.value = t; shared.uSky.value = eye;
    this.irisMat.uniforms.uOpen.value = eye;
    this.sun.intensity = eye * 4.2;
    const sc = viewH / (2 * Math.tan((fov * Math.PI) / 360));
    this.glowMat.uniforms.uScale.value = sc; this.flowerMat.uniforms.uScale.value = sc;
    for (const f of this.fans) f.rotation.y += dt * 1.6;
    for (const w of this.waters) {
      if (w.userData.reflector) {
        w.material.uniforms.uTime.value = t; w.material.uniforms.uCam.value.copy(camPos); if (this.scene.fog) { w.material.uniforms.uFogColor.value.copy(this.scene.fog.color); w.material.uniforms.uFogDensity.value = this.scene.fog.density; }
        const r = w.userData.w; const dx = Math.max(r.x0 - camPos.x, 0, camPos.x - r.x1), dz = Math.max(r.z0 - camPos.z, 0, camPos.z - r.z1);
        w.visible = camPos.y > -1.2 && dx < 30 && dz < 30;
      }
    }
    this.flush();
  }
}
const tick = () => new Promise((r) => setTimeout(r, 0));
