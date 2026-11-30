// OC DNA：与渲染方式无关的角色资产规范。原画资产、造型分区、人设都记在这一份数据里。
import { SLOTS, VARIANTS, CAST, ANCHORS, originOf, variantOf } from './looks.js';
import { FACES, faceOf, SIGNATURE_BY_TAG } from './actions.js';

export const DNA_SCHEMA = 'oc-dna/0.3';
export const BODY_TEMPLATE = 'monkey_hero_sheet';
const ART = { type: 'sheet_sprites', sheet: 'assets/sheet/sheet.png', manifest: 'assets/sheet/sprites.json' };

export const TAGS = ['嘴硬心软', '元气满满', '社恐', '腹黑', '迟到大王', '学霸', '吃货', '中二病', '温柔', '毒舌', '热血', '天然呆', '夜猫子', '话痨'];
const NAMES = ['蕉蕉', '皮皮', '阿桃', '嘟嘟', '毛栗', '跳跳', '团团', '椰子', '花生', '小满', '咕噜', '豆包'];
const PLACES = ['花果山', '水帘洞外', '山脚茶馆', '火焰山驿站', '云端蟠桃园', '雪岭书院'];
const ROLES = ['见习行者', '巡山小校', '桃园看守', '筋斗云陪练', '擂台记分员', '送信的脚夫'];
const HOOKS = ['偷偷给每根棒子都起了名字', '能听懂山雀的八卦', '一直在找一颗会发光的桃子', '发誓要学会第四种变化', '总在月圆夜准时醒来', '把自己的尾巴打了个解不开的结'];
const LIKES = ['仙桃', '翻筋斗', '晒太阳', '下雨天', '听说书', '打擂台', '热茶', '恶作剧'];
const DISLIKES = ['早课', '洗澡', '打雷', '念经', '排队', '认输'];
const CATCH = ['看棒！', '今天也要翻得最高！', '……别看我的尾巴。', '这个嘛，我早就知道了。', '饿了，先吃再说！', '才、才不是特意等你的！'];
const LINES = {
  嘴硬心软: ['才、才不是特意等你的！', '哼，勉强陪你一下。'],
  元气满满: ['今天也要冲鸭！', '出发出发！'],
  社恐: ['……你、你好。', '可以不围观吗……'],
  腹黑: ['呵呵，一切都在计划中。', '你猜我在想什么？'],
  迟到大王: ['我没迟到，是时间跑太快了。', '再睡五分钟……'],
  学霸: ['这一招，有三种拆法。', '先把功课做完。'],
  吃货: ['饿了，先吃再说！', '这个能吃吗？'],
  中二病: ['封印在我右手的力量……要觉醒了！', '凡人，退下吧。'],
  温柔: ['慢慢来，我在呢。', '要不要一起喝杯热茶？'],
  毒舌: ['你这身法，挺勇敢的。', '说重点。'],
  热血: ['燃起来了！', '再来一局！'],
  天然呆: ['诶？我刚刚要干嘛来着？', '云好像棉花糖。'],
  夜猫子: ['白天？那是什么？', '三更的星星最好看。'],
  话痨: ['我跟你说哦——', '然后然后然后！'],
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const pickN = (a, n) => [...a].sort(() => Math.random() - 0.5).slice(0, n);
const uid = () => 'oc_' + Math.random().toString(36).slice(2, 8);

export const getPartId = (dna, slot) => dna.appearance.parts.find((p) => p.slot === slot)?.asset;
export const partOf = (dna, slot) => variantOf(slot, getPartId(dna, slot));
export function setPart(dna, slot, asset) {
  const hit = dna.appearance.parts.find((p) => p.slot === slot);
  if (hit) hit.asset = asset; else dna.appearance.parts.push({ slot, asset });
}
// 各分区的目标色；空对象 = 设定稿原版
export const colorsOf = (dna) => Object.assign({}, ...SLOTS.map((s) => partOf(dna, s.id).colors));
export const isOrigin = (dna) => SLOTS.every((s) => partOf(dna, s.id).origin);

// 标志特征 = 设定稿的固定锚点（所有造型都不变）+ 这个角色自己的毛色和瞳色
export function deriveSignature(dna) {
  return [...ANCHORS, ...['fur', 'eyes'].map((s) => partOf(dna, s)).filter((v) => !v.origin).map((v) => v.name)];
}

export function deriveMotion(tags) {
  const high = ['元气满满', '热血', '话痨', '中二病', '吃货'];
  const low = ['社恐', '夜猫子', '天然呆', '迟到大王', '温柔'];
  const score = tags.reduce((s, t) => s + (high.includes(t) ? 1 : 0) - (low.includes(t) ? 1 : 0), 0);
  const energy = Math.max(0.15, Math.min(0.95, 0.5 + score * 0.2));
  const signature = tags.map((t) => SIGNATURE_BY_TAG[t]).find(Boolean) || 'hello';
  return { idle: energy > 0.6 ? 'bouncy' : energy < 0.4 ? 'lazy' : 'calm', energy: +energy.toFixed(2), signature };
}

export function speak(dna) {
  const pool = [dna.persona.catchphrase, ...dna.persona.tags.flatMap((t) => LINES[t] || [])].filter(Boolean);
  return pick(pool);
}

export const faceIdOf = (dna) => faceOf(dna.expression?.default).id;

function build(name, partIds, persona, face) {
  const dna = {
    schema: DNA_SCHEMA, oc_id: uid(),
    meta: { name, creator: 'local_user', version: 1, license: 'friends_can_coplay', created_at: new Date().toISOString() },
    appearance: { body: { template: BODY_TEMPLATE, species: '' }, art: { ...ART }, parts: SLOTS.map((s) => ({ slot: s.id, asset: partIds[s.id] || originOf(s.id).id })), signature_features: [] },
    expression: { default: faceOf(face).id }, persona, motion_style: deriveMotion(persona.tags), relations: [],
  };
  return refresh(dna);
}
export function refresh(dna) {
  dna.appearance.body.species = partOf(dna, 'fur').species;
  dna.appearance.signature_features = deriveSignature(dna);
  dna.motion_style = deriveMotion(dna.persona.tags);
  return dna;
}

export function castDNA(i = 0) {
  const c = CAST[i] || CAST[0];
  return build(c.name, c.parts, { tags: [...c.tags], catchphrase: c.catchphrase, likes: [...c.likes], dislikes: [...c.dislikes], backstory: c.backstory }, c.face);
}

export function randomDNA() {
  const ids = {};
  for (const s of SLOTS) ids[s.id] = pick(VARIANTS[s.id]).id;
  // 上衣、腰带、裤子避免同色系撞在一起
  const fam = (slot) => variantOf(slot, ids[slot]).fam;
  for (let n = 0; n < 20 && (fam('sash') === fam('top') || fam('pants') === fam('top')); n++) {
    ids.sash = pick(VARIANTS.sash).id; ids.pants = pick(VARIANTS.pants).id;
  }
  return build(pick(NAMES), ids, { tags: pickN(TAGS, 3), catchphrase: pick(CATCH), likes: pickN(LIKES, 2), dislikes: pickN(DISLIKES, 1), backstory: `${pick(PLACES)}的${pick(ROLES)}，${pick(HOOKS)}。` }, pick(FACES).id);
}

export function normalize(dna) {
  if (!dna || dna.schema !== DNA_SCHEMA || !Array.isArray(dna.appearance?.parts)) return castDNA(0);
  for (const s of SLOTS) setPart(dna, s.id, partOf(dna, s.id).id);
  dna.expression = { default: faceIdOf(dna) };
  return refresh(dna);
}
