// 后期管线：场景(HDR+MSAA+深度) → 体积光合成 → 武器层 → 泛光 → 调色/色调映射
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { EYE } from '../world/level.js';

const MAXV = 20;
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Post {
  constructor(renderer, Q, volumes) {
    this.r = renderer; this.Q = Q;
    const va = [], vb = [];
    for (let i = 0; i < MAXV; i++) {
      const v = volumes[i];
      va.push(v ? new THREE.Vector4(v.cx, v.cz, v.hx, v.hz) : new THREE.Vector4(0, 0, 0, 0));
      vb.push(v ? new THREE.Vector4(v.y0, v.y1, v.round, v.k) : new THREE.Vector4(0, 0, 0, 0));
    }
    this.nVol = Math.min(MAXV, volumes.length);
    this.volMat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
        uVA: { value: va }, uVB: { value: vb }, uShear: { value: new THREE.Vector2(EYE.dir.x / -EYE.dir.y, EYE.dir.z / -EYE.dir.y) }, uSky: { value: 1 }, uTime: { value: 0 },
        uHaze: { value: new THREE.Vector4(0, 0, 0, 0) },
      },
      defines: { NV: this.nVol }, depthTest: false, depthWrite: false,
      vertexShader: VS,
      fragmentShader: [
        'varying vec2 vUv; uniform sampler2D tColor; uniform sampler2D tDepth; uniform mat4 uProjInv; uniform mat4 uCamWorld; uniform vec3 uCamPos;',
        'uniform vec4 uVA[NV]; uniform vec4 uVB[NV]; uniform vec2 uShear; uniform float uSky; uniform float uTime; uniform vec4 uHaze;',
        'float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
        'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }',
        'void main(){',
        '  vec3 col = max(texture2D(tColor, vUv).rgb, vec3(0.0)); float depth = texture2D(tDepth, vUv).x;',
        '  vec4 vp = uProjInv * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0); vp /= vp.w;',
        '  float tS = length(vp.xyz); vec3 rd = normalize((uCamWorld * vec4(vp.xyz, 0.0)).xyz); vec3 ro = uCamPos;',
        '  float acc = 0.0;',
        '  if (uSky > 0.003) {',
        '  for (int i = 0; i < NV; i++) {',
        '    vec4 A = uVA[i], B = uVB[i];',
        '    vec3 o = vec3(ro.x - (B.y - ro.y) * uShear.x - A.x, ro.y, ro.z - (B.y - ro.y) * uShear.y - A.y);',
        '    vec3 d = vec3(rd.x + rd.y * uShear.x, rd.y, rd.z + rd.y * uShear.y);',
        '    float t0 = 0.0, t1 = tS;',
        '    float iy = 1.0 / (abs(d.y) < 1e-5 ? 1e-5 : d.y); float ya = (B.x - o.y) * iy, yb = (B.y - o.y) * iy;',
        '    t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb));',
        '    if (B.z > 0.5) {',
        '      float a = dot(d.xz, d.xz), b = dot(o.xz, d.xz), c = dot(o.xz, o.xz) - A.z * A.z; float disc = b * b - a * c;',
        '      if (disc <= 0.0 || a < 1e-8) continue; float sq = sqrt(disc); t0 = max(t0, (-b - sq) / a); t1 = min(t1, (-b + sq) / a);',
        '    } else {',
        '      float ix = 1.0 / (abs(d.x) < 1e-5 ? 1e-5 : d.x), iz = 1.0 / (abs(d.z) < 1e-5 ? 1e-5 : d.z);',
        '      float xa = (-A.z - o.x) * ix, xb = (A.z - o.x) * ix, za = (-A.w - o.z) * iz, zb = (A.w - o.z) * iz;',
        '      t0 = max(t0, max(min(xa, xb), min(za, zb))); t1 = min(t1, min(max(xa, xb), max(za, zb)));',
        '    }',
        '    if (t1 > t0) {',
        '      vec3 mid = ro + rd * (t0 + t1) * 0.5;',
        '      float dust = 0.7 + 0.6 * n(mid.xz * 0.9 + vec2(uTime * 0.05, mid.y * 0.6 - uTime * 0.09));',
        '      float len = t1 - t0; acc += B.w * (1.0 - exp(-len * 0.03)) * dust / (1.0 + t0 * 0.02);',
        '    }',
        '  } }',
        '  col += vec3(1.0, 0.84, 0.56) * (1.0 - exp(-acc * 1.1)) * uSky * 0.2;',
        '  col = mix(col, uHaze.rgb, 1.0 - exp(-tS * uHaze.a));',
        '  gl_FragColor = vec4(col, 1.0); }',
      ].join('\n'),
    });
    this.finalMat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null }, uExposure: { value: 1 }, uTime: { value: 0 }, uDamage: { value: 0 }, uLowHp: { value: 0 }, uFlash: { value: 0 }, uDark: { value: 0 },
        uTint: { value: new THREE.Vector3(1, 1, 1) }, uFade: { value: 0 }, uAspect: { value: 1.6 }, uGlowSelf: { value: 0 }, uHeat: { value: 0 },
      },
      depthTest: false, depthWrite: false, vertexShader: VS,
      fragmentShader: [
        'varying vec2 vUv; uniform sampler2D tColor; uniform float uExposure, uTime, uDamage, uLowHp, uFlash, uDark, uFade, uAspect, uGlowSelf, uHeat; uniform vec3 uTint;',
        'vec3 aces(vec3 x){ x *= 0.78; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }',
        'float h(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }',
        'void main(){',
        '  vec2 c = vUv - 0.5; float r2 = dot(c, c);',
        '  vec2 dir = c * (0.0008 + uDamage * 0.007 + uHeat * 0.0012) * (0.4 + r2 * 3.0);',
        '  vec3 col = vec3(texture2D(tColor, vUv + dir).r, texture2D(tColor, vUv).g, texture2D(tColor, vUv - dir).b);',
        '  col *= uExposure * uTint;',
        '  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));',
        '  col = mix(col, vec3(lum) * vec3(0.92, 1.0, 1.08), 0.12 + uLowHp * 0.6);',           // 暗部略偏冷
        '  col += vec3(0.0, 0.006, 0.012) * (1.0 - smoothstep(0.0, 0.25, lum)) * 0.6;',
        '  { float mx = max(col.r, max(col.g, col.b)); col = mix(col, vec3(lum), 0.34 * smoothstep(0.35, 2.2, mx - lum)); }',   // 单色强光（红色应急灯、炉火）不再把整屏染成纯色
        '  col = aces(col);',
        '  col = pow(col, vec3(1.0 / 2.2));',
        '  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);',                                // 轻微 S 曲线
        '  float vig = smoothstep(0.95, 0.2, length(c * vec2(1.0, 1.0 / max(uAspect, 1.0) * 1.35)) );',
        '  col *= mix(0.76 - uDark * 0.1, 1.0, vig);',
        '  col += vec3(0.75, 0.02, 0.0) * (uDamage * 0.9 + uLowHp * (0.22 + 0.1 * sin(uTime * 5.0))) * (1.0 - vig) ;',
        '  col += vec3(1.0, 0.72, 0.3) * uGlowSelf * 0.1 * pow(1.0 - vig, 2.0);',
        '  col += (h(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 91.7) - 0.5) * 0.013;',
        '  col = mix(col, vec3(1.0, 0.97, 0.9), clamp(uFlash, 0.0, 1.0));',
        '  col *= 1.0 - uFade;',
        '  gl_FragColor = vec4(col, 1.0); }',
      ].join('\n'),
    });
    // 测光：把合成后的场景缩成 32×18 的小图读回来，算出“眼前这一屏平均有多亮”。
    // 用途只有一个：从暗处望向亮处（天窗下、炉口前）时把曝光收住，不让画面发白。读回是异步的，不会卡帧。
    this.rtMeter = new THREE.WebGLRenderTarget(32, 18, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.meterMat = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: null } }, depthTest: false, depthWrite: false, vertexShader: VS,
      fragmentShader: [
        'varying vec2 vUv; uniform sampler2D tColor;',
        'void main(){ float s = 0.0;',
        '  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {',
        '    vec2 o = (vec2(float(i), float(j)) + 0.5) / 4.0 - 0.5;',
        '    vec3 c = max(texture2D(tColor, vUv + o * vec2(1.0 / 32.0, 1.0 / 18.0)).rgb, vec3(0.0));',
        '    s += min(dot(c, vec3(0.2126, 0.7152, 0.0722)), 2.5); }',   // 单点封顶：一盏灯、一口炉不会把整屏的读数拉爆
        '  gl_FragColor = vec4(vec3(sqrt(s / 16.0 / 2.5)), 1.0); }',
      ].join('\n'),
    });
    this.meterBuf = new Uint8Array(32 * 18 * 4); this.meterBusy = false; this.meterN = 0; this.meterLum = -1;
    this.quad = new FullScreenQuad(this.volMat);
    this.size = new THREE.Vector2(2, 2);
    this.makeTargets(2, 2);
  }

  makeTargets(w, h) {
    if (this.rtScene) { this.rtScene.dispose(); this.rtA.dispose(); }
    const depthTexture = new THREE.DepthTexture(w, h); depthTexture.type = THREE.UnsignedIntType;
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.Q.msaa, depthTexture, depthBuffer: true });
    this.rtA = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true });
    if (this.Q.bloom) {
      if (this.bloom) this.bloom.setSize(w, h);
      else this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.26, 0.5, 1.2);
    }
  }
  setSize(w, h) { w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); if (this.size.x === w && this.size.y === h) return; this.size.set(w, h); this.makeTargets(w, h); this.finalMat.uniforms.uAspect.value = w / h; }

  render(scene, camera, vmScene, vmCamera, dt, t, eye) {
    const r = this.r;
    r.setRenderTarget(this.rtScene); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera);
    const u = this.volMat.uniforms;
    u.tColor.value = this.rtScene.texture; u.tDepth.value = this.rtScene.depthTexture;
    u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uCamWorld.value.copy(camera.matrixWorld); u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    u.uSky.value = eye; u.uTime.value = t;
    this.quad.material = this.volMat;
    r.setRenderTarget(this.rtA); r.clear(); this.quad.render(r);
    if (!this.meterBusy && (this.meterN++ % 4) === 0 && r.readRenderTargetPixelsAsync) {
      this.meterMat.uniforms.tColor.value = this.rtA.texture; this.quad.material = this.meterMat;
      r.setRenderTarget(this.rtMeter); this.quad.render(r);
      this.meterBusy = true;
      r.readRenderTargetPixelsAsync(this.rtMeter, 0, 0, 32, 18, this.meterBuf).then(() => {
        const b = this.meterBuf; let s = 0, w = 0;
        for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) { const v = b[(y * 32 + x) * 4] / 255, dx = (x - 15.5) / 16, dy = (y - 8.5) / 9, k = 1 + 1.2 * Math.max(0, 1 - dx * dx - dy * dy); s += v * v * 2.5 * k; w += k; }
        const m = s / w; this.meterLum = this.meterLum < 0 ? m : this.meterLum + (m - this.meterLum) * 0.3; this.meterBusy = false;
      }, () => { this.meterBusy = false; this.meterLum = -1; this.meterN = 1e9; });
      { const gl = r.getContext(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }   // 读回缓冲不要一直占着绑定点
      r.setRenderTarget(this.rtA);
    }
    if (vmScene) { const ac = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(vmScene, vmCamera); r.autoClear = ac; }
    if (this.bloom) this.bloom.render(r, null, this.rtA, dt, false);
    this.finalMat.uniforms.tColor.value = this.rtA.texture; this.finalMat.uniforms.uTime.value = t;
    this.quad.material = this.finalMat;
    r.setRenderTarget(null); this.quad.render(r);
  }
}
