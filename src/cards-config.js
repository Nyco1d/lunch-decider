/**
 * 午餐卡池配置（唯一数据入口）
 *
 * 与 prism-holo-pack 的差异：
 * - 卡池不再是「稀有度随机的角色」，而是「推荐算法已经算好、只做仪式化揭晓的菜品」
 * - 因此每张卡的 rarity 表示的是「匹配强度」，不是掉落概率
 * - character.rigged 一律 false：菜品是图，不做眼球绑定
 */

export const PACK_BRAND = {
  logo: '今天吃啥',
  seriesCode: 'LUNCH · S01',
  tearHint: '◀ 撕开封条 ⟶',
  footerLeft: '按你的偏好筛过一轮',
  footerRight: '今天吃什么',
  microSpec: '非随机 · 算法先算，卡面只负责揭晓',
  backHeadline: '今天吃什么\nAll From Your Daily Pool',
  backSpec: 'PERSONALIZED DROP · 不是开盲盒',
};

export const PACK_THEMES = [
  { name: '米白', code: 'RCE-01', color: '#f2e8d5', highlight: '#fffaf0', shadow: '#b9a686' },
  { name: '奶油', code: 'CRM-02', color: '#f7edd6', highlight: '#fffdf6', shadow: '#c2b191' },
  { name: '牛皮', code: 'KRF-03', color: '#ddc7a3', highlight: '#f5e7c9', shadow: '#9c8258' },
  { name: '燕麦', code: 'OAT-04', color: '#efe5cf', highlight: '#fffcf1', shadow: '#b6a687' },
  { name: '浅灰', code: 'ASH-05', color: '#e9e4da', highlight: '#fbf9f4', shadow: '#b3aca0' },
  { name: '陶粉', code: 'CLY-06', color: '#f2dfd2', highlight: '#fff5ee', shadow: '#c0a08c' },
];

// 匹配强度 → 视觉强度（rank 决定卡面光环与冲击波颜色）
export const RARITY_META = {
  common: { rank: 1, aura: 'rgba(180, 195, 220, 0.0)', shockColor: '#ffffff', autoFlip: true },
  rare: { rank: 2, aura: '#7c6bff', shockColor: '#9b8cff', autoFlip: false },
  holo: { rank: 3, aura: '#3ad8ff', shockColor: '#5ce6ff', autoFlip: false },
  ultra: { rank: 4, aura: '#ffbe2e', shockColor: '#ffd454', autoFlip: false },
  secret: { rank: 5, aura: '#ff5cd6', shockColor: '#ff7ae6', autoFlip: false },
};

export const MASCOT_CONFIG = {
  image: 'assets/characters/mascot.png',
  eyeLeft: { x: 37.5, y: 45.5, size: 7.4 },
  eyeRight: { x: 54.5, y: 44.5, size: 7.4 },
  mouth: { x: 46.2, y: 52.5, width: 7.2 },
  sweat: { x: 63.0, y: 34.0, width: 6.2 },
};

// 4 道菜：先验证「撕包 → 翻牌 → 选卡」链路，之后再扩到完整 45 道
export const CARD_POOL = [
  {
    id: 'gongbao',
    name: '宫保鸡丁盖饭',
    tag: '川菜',
    trait: '重辣命中 · 自带主食',
    serial: '01/04',
    rarity: 'ultra',
    rarityMark: '★★★',
    rarityLabel: '最搭今天',
    frameBg: 'linear-gradient(135deg, #ffd9a8 0%, #d98a4a 34%, #fff0d4 52%, #b8581f 74%, #f2c089 100%)',
    plaqueBg: 'linear-gradient(180deg, rgba(255, 246, 232, 0.94), rgba(240, 220, 190, 0.97))',
    edgeColor: '#8c4a14',
    textColor: '#2e1600',
    windowBg:
      'radial-gradient(66% 56% at 50% 46%, rgba(255, 236, 198, 0.9) 0%, rgba(196, 92, 40, 0.55) 46%, transparent 88%), ' +
      'linear-gradient(165deg, #6e2a10 0%, #b8551e 48%, #361206 100%)',
    character: { image: 'assets/dishes/gongbao.png', rigged: false },
  },
  {
    id: 'hongshaorou',
    name: '红烧肉',
    tag: '本帮菜',
    trait: '油润下饭 · 需要单加主食',
    serial: '02/04',
    rarity: 'holo',
    rarityMark: '◆◆◆',
    rarityLabel: '很对味',
    frameBg: 'linear-gradient(155deg, #d8b48c 0%, #9c5a34 48%, #4a1f10 100%)',
    plaqueBg: 'linear-gradient(180deg, rgba(250, 238, 226, 0.94), rgba(226, 202, 180, 0.96))',
    edgeColor: '#6b3418',
    textColor: '#2a1206',
    windowBg:
      'radial-gradient(80% 60% at 50% 40%, rgba(255, 196, 120, 0.7) 0%, rgba(140, 52, 26, 0.6) 52%, transparent 84%), ' +
      'linear-gradient(170deg, #5c1f0d 0%, #8f3c1c 56%, #24100a 100%)',
    character: { image: 'assets/dishes/hongshaorou.png', rigged: false },
  },
  {
    id: 'fish',
    name: '清蒸鲈鱼',
    tag: '粤菜',
    trait: '不辣 · 蒸制清爽',
    serial: '03/04',
    rarity: 'holo',
    rarityMark: '◆◆◆',
    rarityLabel: '很对味',
    frameBg: 'linear-gradient(155deg, #dbe6e2 0%, #a9c2ba 48%, #6b8681 100%)',
    plaqueBg: 'linear-gradient(180deg, rgba(244, 250, 248, 0.94), rgba(223, 236, 231, 0.96))',
    edgeColor: '#4d6a64',
    textColor: '#102420',
    windowBg:
      'radial-gradient(78% 58% at 50% 24%, rgba(206, 255, 238, 0.7) 0%, rgba(96, 178, 158, 0.42) 52%, transparent 80%), ' +
      'linear-gradient(175deg, #2f7f6c 0%, #145246 58%, #05201a 100%)',
    character: { image: 'assets/dishes/fish.png', rigged: false },
  },
  {
    id: 'salad',
    name: '荞麦鸡胸沙拉',
    tag: '轻食',
    trait: '少油少炸 · 自带主食',
    serial: '04/04',
    rarity: 'rare',
    rarityMark: '◆◆',
    rarityLabel: '也不错',
    frameBg: 'linear-gradient(155deg, #e2efd9 0%, #b4d39f 48%, #6e9a5c 100%)',
    plaqueBg: 'linear-gradient(180deg, rgba(246, 252, 241, 0.94), rgba(226, 239, 217, 0.96))',
    edgeColor: '#5c8450',
    textColor: '#14240f',
    windowBg:
      'radial-gradient(80% 55% at 50% 22%, rgba(230, 255, 190, 0.75) 0%, rgba(112, 200, 128, 0.34) 52%, transparent 78%), ' +
      'linear-gradient(175deg, #4f9c58 0%, #256436 58%, #0d2e18 100%)',
    character: { image: 'assets/dishes/salad.png', rigged: false },
  },
];
