// 表情与动作库。动作 = 若干步，每步指定姿势、表情和一段位移 / 缩放动画；素材只用设定稿里的 8 个姿势和 4 个表情。
export const FACES = [
  { id: 'grin', name: '咧嘴坏笑', origin: true, from: '主立绘原版' },
  { id: 'angry', name: '咬牙生气', from: '取自战斗姿势' },
  { id: 'pout', name: '嘟嘴思考', from: '取自思考姿势' },
  { id: 'laugh', name: '眯眼大笑', from: '取自贪吃姿势' },
];
export const faceOf = (id) => FACES.find((f) => f.id === id) || FACES[0];

const B = { transformOrigin: '50% 100%' }, C = { transformOrigin: '50% 55%' };
const kf = (origin, ...frames) => frames.map((f) => ({ ...origin, ...(typeof f === 'string' ? { transform: f } : f) }));
// 位移用百分比，随角色显示大小等比变化
export const FX = {
  pop: { frames: kf(B, { transform: 'scale(.94)', opacity: .4 }, { transform: 'none', opacity: 1 }), ms: 240, easing: 'ease-out' },
  turn: { frames: kf(B, 'scaleX(.72)', 'none'), ms: 280, easing: 'ease-out' },
  nod: { frames: kf(B, 'none', 'translateY(1.2%) scale(1.015,.985)', 'none'), ms: 500, iterations: 2 },
  jump: { frames: kf(B, 'scale(1.06,.92)', { transform: 'translateY(-13%) scale(.96,1.05)', offset: .35 }, { transform: 'scale(1.05,.95)', offset: .7 }, 'none'), ms: 800, easing: 'cubic-bezier(.3,.7,.4,1)' },
  wave: { frames: kf(B, 'none', 'translateY(-4%) rotate(-3deg)', 'rotate(3deg)', 'translateY(-4%) rotate(-3deg)', 'rotate(3deg)', 'none'), ms: 1100 },
  bounce: { frames: kf(B, 'none', 'translateY(-3%) scale(.99,1.02)'), ms: 380, iterations: 4, direction: 'alternate', easing: 'ease-in-out' },
  stomp: { frames: kf(B, 'none', { transform: 'translateY(-2.5%)', offset: .4 }, { transform: 'scale(1.04,.95)', offset: .6 }, 'none'), ms: 360, iterations: 4 },
  shake: { frames: kf(B, 'translateX(-1.2%)', 'translateX(1.2%)'), ms: 110, iterations: 5, direction: 'alternate', easing: 'linear' },
  sway: { frames: kf(B, 'rotate(-1.6deg)', 'rotate(1.6deg)'), ms: 1100, iterations: 2, direction: 'alternate', easing: 'ease-in-out' },
  tilt: { frames: kf(B, 'rotate(-2deg)', 'rotate(2.5deg)'), ms: 1100, iterations: 2, direction: 'alternate', easing: 'ease-in-out' },
  lunge: { frames: kf(B, 'translateX(-5%) scale(.97,1.02)', { transform: 'translateX(7%) scale(1.05,.97)', offset: .25 }, { transform: 'translateX(5%)', offset: .7 }, 'none'), ms: 900, easing: 'ease-out' },
  somersault: { frames: kf(C, 'translateY(0) rotate(0)', { transform: 'translateY(-34%) rotate(-140deg)', offset: .4 }, { transform: 'translateY(-30%) rotate(-250deg)', offset: .62 }, 'translateY(0) rotate(-360deg)'), ms: 900, easing: 'ease-in-out' },
  walkL: { frames: kf(B, 'translateX(16%)', 'translate(8%,-2%)', 'translateX(0)', 'translate(-8%,-2%)', 'translateX(-16%)'), ms: 1300, easing: 'linear' },
  walkR: { frames: kf(B, 'translateX(-16%) scaleX(-1)', 'translate(-8%,-2%) scaleX(-1)', 'translateX(0) scaleX(-1)', 'translate(8%,-2%) scaleX(-1)', 'translateX(16%) scaleX(-1)'), ms: 1300, easing: 'linear' },
  beat: { frames: kf(B, 'scale(1.05,.94)', { transform: 'translateY(-3%) scale(.98,1.03)', offset: .45 }, 'none'), ms: 380, easing: 'ease-out' },
  beatFlip: { frames: kf(B, 'scale(-1.05,.94)', { transform: 'translateY(-3%) scale(-.98,1.03)', offset: .45 }, 'scaleX(-1)'), ms: 380, easing: 'ease-out', hold: true },
};
export const durationOf = (step) => { const f = FX[step.fx]; return step.ms || (f ? f.ms * (f.iterations || 1) : 500); };

// say: 'catch' 用角色自己的口头禅，'line' 按性格抽一句，其余是固定台词
export const ACTIONS = [
  { id: 'hello', group: '情绪', name: '打招呼', desc: '笑着抬手招呼', steps: [{ pose: 'main', face: 'laugh', clip: 'hello', ms: 1600, say: 'catch' }] },
  { id: 'laugh', group: '情绪', name: '哈哈大笑', desc: '笑到一颠一颠', steps: [{ pose: 'main', face: 'laugh', clip: 'laugh', ms: 1500, say: '哈哈哈哈！' }] },
  { id: 'angry', group: '情绪', name: '气鼓鼓', desc: '咬着牙原地跺脚', steps: [{ pose: 'main', face: 'angry', clip: 'angry', ms: 1500, say: '哼！' }] },
  { id: 'daze', group: '情绪', name: '发呆', desc: '嘟着嘴慢慢晃', steps: [{ pose: 'main', face: 'pout', clip: 'daze', ms: 2400, say: '……' }] },
  { id: 'strike', group: '招式', name: '出招', desc: '抡棒蓄力，一步冲出去横扫，再收势', steps: [{ pose: 'main', face: 'angry', clip: 'strike', ms: 1500, say: '看棒！' }, { pose: 'fight', fx: 'pop', ms: 700 }] },
  { id: 'somersault', group: '招式', name: '翻筋斗', desc: '原地腾空翻一圈', steps: [{ pose: 'main', face: 'laugh', clip: 'somersault', ms: 1300, say: '走你！' }] },
  { id: 'spin', group: '招式', name: '转一圈', desc: '按转面图转一整圈', steps: [{ pose: 'turn_front', fx: 'turn' }, { pose: 'turn_side', fx: 'turn' }, { pose: 'turn_back', fx: 'turn' }, { pose: 'turn_back2', fx: 'turn' }, { pose: 'main', fx: 'pop', ms: 300 }] },
  { id: 'jump', group: '招式', name: '跳跃', desc: '蹲一下再跳起来', steps: [{ pose: 'main', clip: 'jump', ms: 1000 }] },
  { id: 'eat', group: '日常', name: '吃桃', desc: '抱着仙桃啃', steps: [{ pose: 'eat', fx: 'bounce', say: '这桃儿，甜！' }] },
  { id: 'think', group: '日常', name: '思考', desc: '托着下巴歪头想', steps: [{ pose: 'think', fx: 'tilt', say: '嗯……让俺想想。' }] },
  { id: 'patrol', group: '日常', name: '巡山', desc: '扛着棒走过去再走回来，左右脚交替、手臂跟着摆', steps: [{ pose: 'main', clip: 'patrol', ms: 3600, say: '巡山喽——' }] },
  { id: 'dance', group: '日常', name: '跳舞', desc: '踩八拍扭胯、甩棒、抬脚，最后转一圈收尾', steps: [{ pose: 'main', face: 'laugh', clip: 'dance', ms: 3200 }, { pose: 'turn_front', fx: 'turn' }, { pose: 'turn_side', fx: 'turn' }, { pose: 'turn_back', fx: 'turn' }, { pose: 'turn_back2', fx: 'turn' }, { pose: 'main', face: 'laugh', fx: 'pop', ms: 300 }] },
];
export const actionOf = (id) => ACTIONS.find((a) => a.id === id);
// 招牌动作：由性格标签决定，写进 OC DNA 的 motion_style.signature
export const SIGNATURE_BY_TAG = { 热血: 'strike', 中二病: 'somersault', 吃货: 'eat', 元气满满: 'hello', 话痨: 'laugh', 社恐: 'daze', 天然呆: 'daze', 学霸: 'think', 腹黑: 'think', 毒舌: 'angry', 嘴硬心软: 'angry', 迟到大王: 'patrol', 夜猫子: 'patrol', 温柔: 'hello' };
