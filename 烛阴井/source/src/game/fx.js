// 粒子与弹道：火星 / 余烬（加色）、烟与墨（混合）、曳光线
import * as THREE from 'three';

class Pool {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.base = new Float32Array(n * 4);
    this.size = new Float32Array(n); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n); this.drag = new Float32Array(n); this.grow = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    this.aP = new THREE.BufferAttribute(this.pos, 3); this.aC = new THREE.BufferAttribute(this.col, 4); this.aS = new THREE.BufferAttribute(this.size, 1);
    for (const a of [this.aP, this.aC, this.aS]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aP); g.setAttribute('aCol', this.aC); g.setAttribute('aSize', this.aS);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uScale; void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize <= 0.0 ? 0.0 : min(aSize * uScale / max(-mv.z, 0.3), 600.0); }',
      fragmentShader: additive
        ? 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 1.8); gl_FragColor = vec4(vC.rgb * a * vC.a, 1.0); }'
        : 'varying vec4 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p) * 2.0; float a = smoothstep(1.0, 0.25, d) * (0.75 + 0.25 * sin(p.x * 9.0 + vC.r * 40.0) * sin(p.y * 7.0)); gl_FragColor = vec4(vC.rgb, a * vC.a); }',
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = additive ? 10 : 9; scene.add(this.pts);
  }
  add(x, y, z, vx, vy, vz, r, g, b, a, size, life, grav, drag, grow) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.base[i * 4] = r; this.base[i * 4 + 1] = g; this.base[i * 4 + 2] = b; this.base[i * 4 + 3] = a;
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.drag[i] = drag; this.grow[i] = grow;
  }
  update(dt) {
    const { pos, vel, col, base, size, life, max, grav, drag, grow } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { size[i] = 0; continue; }
      const k = Math.max(0, 1 - drag[i] * dt);
      vel[i * 3] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - grav[i] * dt; vel[i * 3 + 2] *= k;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      size[i] += grow[i] * dt;
      const f = life[i] / max[i], fade = Math.min(1, f * 2.2) * Math.min(1, (1 - f) * 12 + 0.25);
      col[i * 4] = base[i * 4]; col[i * 4 + 1] = base[i * 4 + 1]; col[i * 4 + 2] = base[i * 4 + 2]; col[i * 4 + 3] = base[i * 4 + 3] * fade;
    }
    this.aP.needsUpdate = true; this.aC.needsUpdate = true; this.aS.needsUpdate = true;
  }
}

export class FX {
  constructor(scene) {
    this.add = new Pool(scene, 2600, true);
    this.alpha = new Pool(scene, 700, false);
    const K = this.K = 96; this.ti = 0;
    this.tp = new Float32Array(K * 6); this.tc = new Float32Array(K * 6); this.tl = new Float32Array(K); this.tb = new Float32Array(K * 3);
    const g = new THREE.BufferGeometry();
    this.tpA = new THREE.BufferAttribute(this.tp, 3); this.tcA = new THREE.BufferAttribute(this.tc, 3);
    g.setAttribute('position', this.tpA); g.setAttribute('color', this.tcA);
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 10; scene.add(this.lines);
  }
  // 火星四溅：c 为线性 rgb（可 >1 触发泛光）
  spark(x, y, z, n, c, speed = 4, life = 0.5, size = 0.07, grav = 9, nx = 0, ny = 0, nz = 0) {
    for (let i = 0; i < n; i++) {
      let vx = Math.random() * 2 - 1, vy = Math.random() * 2 - 1, vz = Math.random() * 2 - 1;
      const l = Math.hypot(vx, vy, vz) + 1e-4, s = speed * (0.3 + Math.random() * 0.9);
      vx = (vx / l + nx * 1.2) * s; vy = (vy / l + ny * 1.2) * s; vz = (vz / l + nz * 1.2) * s;
      this.add.add(x, y, z, vx, vy, vz, c[0], c[1], c[2], 1, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random()), grav, 1.2, 0);
    }
  }
  glow(x, y, z, c, size, life) { this.add.add(x, y, z, 0, 0, 0, c[0], c[1], c[2], 1, size, life, 0, 0, 0); }
  mote(x, y, z, c, size, life, vy = 0.3) { this.add.add(x, y, z, (Math.random() - 0.5) * 0.3, vy * (0.5 + Math.random()), (Math.random() - 0.5) * 0.3, c[0], c[1], c[2], 1, size, life, -0.05, 0.3, 0); }
  smoke(x, y, z, n, shade = 0.1, size = 0.8, life = 2.2, rise = 0.6, alpha = 0.3, spread = 0.5) {
    for (let i = 0; i < n; i++) this.alpha.add(x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 0.5, rise * (0.5 + Math.random()), (Math.random() - 0.5) * 0.5, shade, shade, shade * 1.05, alpha, size * (0.7 + Math.random() * 0.6), life * (0.7 + Math.random() * 0.6), -0.02, 0.5, size * 0.55);
  }
  tracer(ax, ay, az, bx, by, bz, c, life = 0.09) {
    const i = this.ti; this.ti = (i + 1) % this.K;
    this.tp.set([ax, ay, az, bx, by, bz], i * 6); this.tb.set(c, i * 3); this.tl[i] = life;
  }
  update(dt, scale) {
    this.add.mat.uniforms.uScale.value = scale; this.alpha.mat.uniforms.uScale.value = scale;
    this.add.update(dt); this.alpha.update(dt);
    for (let i = 0; i < this.K; i++) {
      if (this.tl[i] > 0) this.tl[i] -= dt;
      const f = Math.max(0, this.tl[i]) * 10;
      const r = this.tb[i * 3] * f, g = this.tb[i * 3 + 1] * f, b = this.tb[i * 3 + 2] * f;
      this.tc.set([r * 0.15, g * 0.15, b * 0.15, r, g, b], i * 6);
    }
    this.tpA.needsUpdate = true; this.tcA.needsUpdate = true;
  }
}
