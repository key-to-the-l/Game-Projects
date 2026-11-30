// 造型库：每个造型都是设定稿原画某个分区的换色，所以换上去线稿、明暗和原画一致。
// origin = 设定稿原版；colors 的键是分区名，值是目标色。crop 是主立绘上的缩略图取景 [x, y, 边长]。
export const ANCHORS = ['冲天炸毛', '金箍', '如意棒', '交领短褂', '手脚绷带', '卷尾'];

export const SLOTS = [
  { id: 'fur', name: '毛色', crop: [340, 0, 600] },
  { id: 'top', name: '上衣', crop: [430, 440, 430] },
  { id: 'sash', name: '腰带', crop: [440, 700, 320] },
  { id: 'pants', name: '裤子', crop: [360, 850, 460] },
  { id: 'band', name: '头箍', crop: [390, 50, 440] },
  { id: 'eyes', name: '瞳色', crop: [510, 170, 280] },
  { id: 'staff', name: '如意棒', crop: [0, 900, 430] },
];

const GOLD = '#f1b131', RED = '#c8452c';
export const VARIANTS = {
  fur: [
    { id: 'fur_brown', name: '棕毛', species: '行者猴', origin: true, fam: 'brown', tags: ['棕', '经典'], colors: {} },
    { id: 'fur_gold', name: '金毛', species: '金丝猴', fam: 'yellow', tags: ['金', '暖', '活泼'], colors: { fur: '#e59a32' } },
    { id: 'fur_snow', name: '雪毛', species: '雪猴', fam: 'white', tags: ['白', '冷', '安静'], colors: { fur: '#f2ede6' } },
    { id: 'fur_night', name: '夜毛', species: '夜猴', fam: 'black', tags: ['黑', '神秘'], colors: { fur: '#3d3650' } },
    { id: 'fur_grey', name: '灰毛', species: '灰猴', fam: 'grey', tags: ['灰', '沉稳'], colors: { fur: '#8f8a88' } },
    { id: 'fur_red', name: '赤毛', species: '赤猴', fam: 'red', tags: ['红', '热血'], colors: { fur: '#b04a28' } },
    { id: 'fur_pink', name: '莓毛', species: '草莓猴', fam: 'pink', tags: ['粉', '甜'], colors: { fur: '#ee8fae' } },
    { id: 'fur_mint', name: '薄荷毛', species: '薄荷猴', fam: 'green', tags: ['青', '清爽'], colors: { fur: '#6cc4b0' } },
  ],
  top: [
    { id: 'top_vermilion', name: '朱红短褂', origin: true, fam: 'red', tags: ['红', '热血'], colors: {} },
    { id: 'top_yellow', name: '明黄短褂', fam: 'yellow', tags: ['黄', '明亮'], colors: { top: '#ecae2e', trim: RED } },
    { id: 'top_indigo', name: '靛蓝短褂', fam: 'blue', tags: ['蓝', '沉稳'], colors: { top: '#2f62b8', trim: GOLD } },
    { id: 'top_green', name: '松绿短褂', fam: 'green', tags: ['绿', '山林'], colors: { top: '#2f9370', trim: GOLD } },
    { id: 'top_plum', name: '绛紫短褂', fam: 'purple', tags: ['紫', '神秘'], colors: { top: '#7d4fb5', trim: GOLD } },
    { id: 'top_pink', name: '桃粉短褂', fam: 'pink', tags: ['粉', '甜'], colors: { top: '#ef8fa6', trim: '#fbe6c2' } },
    { id: 'top_white', name: '月白短褂', fam: 'white', tags: ['白', '素净'], colors: { top: '#efe8d8', trim: RED } },
    { id: 'top_black', name: '玄黑短褂', fam: 'black', tags: ['黑', '酷'], colors: { top: '#45414d', trim: RED } },
  ],
  sash: [
    { id: 'sash_yellow', name: '明黄腰带', origin: true, fam: 'yellow', tags: ['黄'], colors: {} },
    { id: 'sash_red', name: '朱红腰带', fam: 'red', tags: ['红'], colors: { sash: '#d24428' } },
    { id: 'sash_indigo', name: '靛蓝腰带', fam: 'blue', tags: ['蓝'], colors: { sash: '#2f62b8' } },
    { id: 'sash_green', name: '翠绿腰带', fam: 'green', tags: ['绿'], colors: { sash: '#3aa35a' } },
    { id: 'sash_plum', name: '绛紫腰带', fam: 'purple', tags: ['紫'], colors: { sash: '#7d4fb5' } },
    { id: 'sash_white', name: '月白腰带', fam: 'white', tags: ['白'], colors: { sash: '#f1ecdf' } },
    { id: 'sash_black', name: '玄黑腰带', fam: 'black', tags: ['黑'], colors: { sash: '#3f3c47' } },
  ],
  pants: [
    { id: 'pants_navy', name: '藏青灯笼裤', origin: true, fam: 'blue', tags: ['蓝', '经典'], colors: {} },
    { id: 'pants_umber', name: '赭石灯笼裤', fam: 'brown', tags: ['棕', '朴素'], colors: { pants: '#8c4f2f' } },
    { id: 'pants_green', name: '墨绿灯笼裤', fam: 'green', tags: ['绿'], colors: { pants: '#2f5f4c' } },
    { id: 'pants_plum', name: '绛紫灯笼裤', fam: 'purple', tags: ['紫'], colors: { pants: '#5d4391' } },
    { id: 'pants_red', name: '朱红灯笼裤', fam: 'red', tags: ['红'], colors: { pants: '#b23a2c' } },
    { id: 'pants_cream', name: '米白灯笼裤', fam: 'white', tags: ['白'], colors: { pants: '#e3d8c0' } },
    { id: 'pants_black', name: '炭黑灯笼裤', fam: 'black', tags: ['黑'], colors: { pants: '#35343c' } },
  ],
  band: [
    { id: 'band_red', name: '朱红金箍', origin: true, fam: 'red', tags: ['红', '齐天'], colors: {} },
    { id: 'band_indigo', name: '靛蓝金箍', fam: 'blue', tags: ['蓝'], colors: { band: '#2f62b8' } },
    { id: 'band_green', name: '翠绿金箍', fam: 'green', tags: ['绿'], colors: { band: '#2f9370' } },
    { id: 'band_plum', name: '绛紫金箍', fam: 'purple', tags: ['紫'], colors: { band: '#7d4fb5' } },
    { id: 'band_white', name: '月白金箍', fam: 'white', tags: ['白'], colors: { band: '#efe8d8' } },
    { id: 'band_black', name: '玄黑金箍', fam: 'black', tags: ['黑'], colors: { band: '#3f3c47' } },
  ],
  eyes: [
    { id: 'eyes_gold', name: '金瞳', origin: true, fam: 'yellow', tags: ['金', '火眼金睛'], colors: {} },
    { id: 'eyes_green', name: '碧瞳', fam: 'green', tags: ['绿'], colors: { eyes: '#35c26b' } },
    { id: 'eyes_blue', name: '冰蓝瞳', fam: 'blue', tags: ['蓝', '冷'], colors: { eyes: '#3aa0e8' } },
    { id: 'eyes_red', name: '绯红瞳', fam: 'red', tags: ['红', '危险'], colors: { eyes: '#e0453a' } },
    { id: 'eyes_violet', name: '紫瞳', fam: 'purple', tags: ['紫', '神秘'], colors: { eyes: '#9a5be0' } },
  ],
  staff: [
    { id: 'staff_red', name: '朱红棒身', origin: true, fam: 'red', tags: ['红', '齐天'], colors: {} },
    { id: 'staff_iron', name: '玄铁棒身', fam: 'black', tags: ['黑', '重'], colors: { staff: '#3c3c46' } },
    { id: 'staff_jade', name: '青玉棒身', fam: 'green', tags: ['青', '灵'], colors: { staff: '#2f9390' } },
    { id: 'staff_indigo', name: '靛蓝棒身', fam: 'blue', tags: ['蓝'], colors: { staff: '#2f62b8' } },
    { id: 'staff_plum', name: '绛紫棒身', fam: 'purple', tags: ['紫'], colors: { staff: '#7d4fb5' } },
  ],
};

export const originOf = (slot) => VARIANTS[slot].find((v) => v.origin);
export const variantOf = (slot, id) => VARIANTS[slot].find((v) => v.id === id) || originOf(slot);

// 官方阵容：同一套设定稿，换毛色和行头
export const CAST = [
  { name: '石蛋', face: 'grin', parts: {}, tags: ['热血', '中二病', '吃货'], catchphrase: '俺这根棒子，可不是摆设！', likes: ['仙桃', '翻筋斗'], dislikes: ['念经'], backstory: '花果山出身的见习行者，偷学了七十二变里的三变，正在攒筋斗云的首付。' },
  { name: '阿橘', face: 'laugh', parts: { fur: 'fur_gold', top: 'top_indigo', band: 'band_indigo', eyes: 'eyes_blue', pants: 'pants_cream' }, tags: ['元气满满', '话痨', '迟到大王'], catchphrase: '今天的故事，保证比昨天的离谱！', likes: ['说书', '橘子'], dislikes: ['冷场'], backstory: '山脚茶馆的说书学徒，一身金毛晒得发亮，能把迟到的理由讲成连载。' },
  { name: '小雪', face: 'pout', parts: { fur: 'fur_snow', top: 'top_plum', sash: 'sash_white', band: 'band_plum', eyes: 'eyes_blue' }, tags: ['社恐', '温柔', '学霸'], catchphrase: '……这招，我在书上看过。', likes: ['温泉', '抄经'], dislikes: ['被围观'], backstory: '雪岭书院最安静的学生，棍法全是照着古籍自学的，一次都没在人前用过。' },
  { name: '墨团', face: 'grin', parts: { fur: 'fur_night', top: 'top_black', sash: 'sash_red', pants: 'pants_black', band: 'band_black', eyes: 'eyes_red', staff: 'staff_iron' }, tags: ['腹黑', '夜猫子', '毒舌'], catchphrase: '白天的事，等天黑了再说。', likes: ['夜路', '浓茶'], dislikes: ['早课'], backstory: '只在夜里巡山的守夜猴，没人见过他睡觉，也没人敢问。' },
  { name: '青梅', face: 'laugh', parts: { fur: 'fur_mint', top: 'top_green', sash: 'sash_white', pants: 'pants_umber', band: 'band_green', eyes: 'eyes_green', staff: 'staff_jade' }, tags: ['天然呆', '温柔', '吃货'], catchphrase: '诶？梅子熟了吗？', likes: ['梅子', '午睡'], dislikes: ['赶路'], backstory: '梅林里长大的采果猴，走到哪儿都先找树荫，青玉棒主要用来打梅子。' },
  { name: '赤焰', face: 'angry', parts: { fur: 'fur_red', top: 'top_yellow', sash: 'sash_red', pants: 'pants_red' }, tags: ['热血', '嘴硬心软', '话痨'], catchphrase: '再来一局！这次不算！', likes: ['擂台', '辣锅'], dislikes: ['认输'], backstory: '火焰山脚下的擂台常客，输了从来不认，第二天照样带着伤来。' },
];
