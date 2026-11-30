import { buildLevel } from '../src/world/level.js';
import { World } from '../src/world/physics.js';
import { LevelBake } from '../src/render/bake.js';
const L = buildLevel(); const world = new World(L);
for (const s of L.solids) if (s.door) s.off = true;
let t = Date.now();
const bake = new LevelBake(L, world, {}, { cell: +process.argv[2] || 1 });
let tris = 0; for (const [m, g] of bake.groups) tris += g.length / 3;
console.log('verts', bake.n, 'tris', tris, 'mats', bake.groups.size, 'mesh ms', Date.now() - t, 'dead', bake.dead.reduce((a, b) => a + b, 0));
t = Date.now();
for (const p of bake.bakeSteps()) { }
let ent = 0, zero = []; bake.entries.forEach((e, i) => { ent += e.i.length; if (!e.i.length) zero.push(i + ':' + L.lamps[i].kind + '@' + [L.lamps[i].x, L.lamps[i].y, L.lamps[i].z]); });
console.log('bake ms', Date.now() - t, 'rays', bake.rays, 'entries', ent, 'zero lamps', zero.join(' | '));
t = Date.now(); for (let i = 0; i < L.lamps.length; i++) bake.setLamp(i, 1); console.log('setAll ms', Date.now() - t);
console.log([...bake.groups].map(([m, g]) => m + ':' + g.length / 3).join(' '));
