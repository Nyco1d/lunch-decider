// 模拟外卖店铺表。全部为虚构店名，不指向任何真实品牌。
// eta = 预计送达分钟数（含制作与配送）；minOrder = 起送价（元）；dist = 距离（km）
// 一家人单点一份午餐的现实约束：起送价常常是凑单痛点，配送时间决定还能不能等。
export const SHOPS = {
  chuan: {
    name: '蜀香川菜馆', cuisine: '川菜', eta: 26, minOrder: 20, rating: 4.7, dist: 1.2,
  },
  xiang: {
    name: '湘味人家', cuisine: '湘菜', eta: 27, minOrder: 20, rating: 4.6, dist: 1.6,
  },
  yue: {
    name: '粤味茶餐厅', cuisine: '粤菜', eta: 31, minOrder: 25, rating: 4.6, dist: 2.1,
  },
  lu: {
    name: '鲁香居', cuisine: '鲁菜', eta: 33, minOrder: 30, rating: 4.5, dist: 2.8,
  },
  su: {
    name: '苏杭小馆', cuisine: '苏菜', eta: 30, minOrder: 25, rating: 4.5, dist: 2.4,
  },
  zhe: {
    name: '浙里家常', cuisine: '浙菜', eta: 28, minOrder: 22, rating: 4.6, dist: 1.9,
  },
  min: {
    name: '闽南小厨', cuisine: '闽菜', eta: 30, minOrder: 25, rating: 4.4, dist: 2.6,
  },
  hui: {
    name: '徽州味道', cuisine: '徽菜', eta: 34, minOrder: 30, rating: 4.4, dist: 3.2,
  },
  xibei: {
    name: '西北面馆', cuisine: '西北菜', eta: 22, minOrder: 15, rating: 4.6, dist: 0.9,
  },
  riliao: {
    name: '樱之便当', cuisine: '日料', eta: 32, minOrder: 30, rating: 4.7, dist: 2.5,
  },
  qingshi: {
    name: '轻食研究所', cuisine: '轻食', eta: 21, minOrder: 25, rating: 4.5, dist: 1.1,
  },
  xijian: {
    name: '西简食堂', cuisine: '西式简餐', eta: 26, minOrder: 22, rating: 4.4, dist: 1.8,
  },
  kuaican: {
    name: '快客便当', cuisine: '快餐', eta: 19, minOrder: 15, rating: 4.3, dist: 0.7,
  },
  jiachang: {
    name: '家味小炒', cuisine: '家常', eta: 25, minOrder: 20, rating: 4.5, dist: 1.4,
  },
  mala: {
    name: '麻辣江湖', cuisine: '麻辣自选', eta: 26, minOrder: 20, rating: 4.5, dist: 1.5,
  },
  zhoufen: {
    name: '粥粉世家', cuisine: '粥粉面', eta: 21, minOrder: 15, rating: 4.6, dist: 1.0,
  },
};

// 一道菜的「一个人点得起吗」提示。
// 起送价高于单价时，如实说明要凑单，而不是把人拦在门外。
export function shopOf(shopId) {
  return SHOPS[shopId] || null;
}

// 返回 { shop, shortBy } —— shortBy 是还差多少钱才到起送价
export function deliveryNote(shopId, priceText) {
  const shop = SHOPS[shopId];
  if (!shop) return { shop: null, shortBy: 0 };
  const lo = parseInt(String(priceText || '').split(/[–\-]/)[0], 10);
  const price = Number.isFinite(lo) ? lo : 0;
  return { shop, shortBy: Math.max(0, shop.minOrder - price) };
}
