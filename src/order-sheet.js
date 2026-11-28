// 演示用下单确认层（玻璃质感果冻）
// 只读 dishes-data 与 shops.js，不改任何业务状态；确认后仅回调 onDone。
// 地址 / 联系人 / 联系方式可编辑并持久化；不涉及真实下单或支付。
import { shopOf } from './shops.js';
import { makeQr, qrToHtml } from './qr.js';

const PACK_FEE = 1.5;
const BASE_DELIVERY = 2.9;
const FAST_EXTRA = 4;
const COUPON = 3;
const LS_ADDR = 'lunch.addr.v1';
const DEFAULT_ADDR = { addr: '办公室 · 3 号楼 12F', name: '没意思啦', tel: '138****8888' };

/* ── 工具 ───────────────────────────────────────── */

function priceOf(p) {
  const s = String(p || '');
  const m = s.match(/(\d+(?:\.\d+)?)\s*[–\-~—]\s*(\d+(?:\.\d+)?)/);
  if (m) return (parseFloat(m[1]) + parseFloat(m[2])) / 2;
  const n = parseFloat(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function yuan(n) {
  const v = Math.round(n * 10) / 10;
  return '¥' + (Number.isInteger(v) ? String(v) : v.toFixed(1));
}

function hhmm(ts) {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function mmdd(ts) {
  const d = new Date(ts);
  return (d.getMonth() + 1) + '/' + d.getDate();
}

// 标准配送 25–60 分钟随机；1 对 1 急送固定比标准快 12 分钟（最快 15 分钟）
function makeDelivery() {
  const std = 25 + Math.floor(Math.random() * 36);
  const fast = Math.max(15, std - 12);
  return { std, fast };
}

// 时刻区间 = 现在 → 预计送达（这是用户要的语义）
function slot(minutes) {
  const now = Date.now();
  return hhmm(now) + '-' + hhmm(now + minutes * 60000);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function loadAddr() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_ADDR) || '{}');
    return {
      addr: String(raw.addr || DEFAULT_ADDR.addr),
      name: String(raw.name || DEFAULT_ADDR.name),
      tel: String(raw.tel || DEFAULT_ADDR.tel),
    };
  } catch {
    return { ...DEFAULT_ADDR };
  }
}

function saveAddr(a) {
  try { localStorage.setItem(LS_ADDR, JSON.stringify(a)); } catch {}
}

/* 彩带粒子：挂 body + fixed，避开 .os-sheet 的 overflow 裁剪。
   向上喷出 → 重力下落 → 边转边淡出。 */
const CONFETTI_COLORS = [
  '#ffd166', '#ff8fa3', '#7dd3a0', '#8ecae6',
  '#c9a0ff', '#ffb26b', '#f4e285', '#ffffff',
];

function burstStars(x, y) {
  const N = 56;
  for (let i = 0; i < N; i += 1) {
    const s = document.createElement('i');
    s.className = 'os-confetti';
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];

    // 以向上为主、左右扇形散开
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.7;
    const dist = 70 + Math.random() * 140;
    s.style.setProperty('--tx', (Math.cos(ang) * dist).toFixed(1) + 'px');
    s.style.setProperty('--ty', (Math.sin(ang) * dist).toFixed(1) + 'px');
    s.style.setProperty('--fall', (70 + Math.random() * 110).toFixed(0) + 'px');
    s.style.setProperty('--rot', (Math.random() * 900 - 450).toFixed(0) + 'deg');
    s.style.setProperty('--d', (1.1 + Math.random() * 0.7).toFixed(2) + 's');
    s.style.setProperty('--dl', (Math.random() * 0.14).toFixed(2) + 's');
    if (Math.random() < 0.45) s.style.borderRadius = '50%';
    if (Math.random() < 0.3) s.style.height = '7px';

    document.body.appendChild(s);
    setTimeout(() => s.remove(), 2600);
  }
}

/* 预约时段：今天是 now+1h 起、20 分钟一格、到 22:00 收；往后几天从 10:30 开始 */
function reserveSlots(dayOffset) {
  const STEP = 20;
  const out = [];
  const dayBase = new Date();
  dayBase.setDate(dayBase.getDate() + dayOffset);
  dayBase.setHours(0, 0, 0, 0);

  let startMin;
  if (dayOffset === 0) {
    const nowMin = (Date.now() - dayBase.getTime()) / 60000;
    startMin = Math.ceil((nowMin + 60) / STEP) * STEP;
  } else {
    startMin = 10 * 60 + 30; // 10:30
  }
  const endMin = 22 * 60; // 22:00

  for (let m = startMin; m <= endMin - STEP; m += STEP) {
    const from = dayBase.getTime() + m * 60000;
    const to = from + STEP * 60000;
    out.push({ key: String(from), label: hhmm(from) + '-' + hhmm(to), dayOffset });
  }
  return out;
}

function dayLabel(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const w = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  if (offset === 0) return '今天(周' + w + ')';
  if (offset === 1) return '明天(周' + w + ')';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日(周' + w + ')';
}

/* ── 主入口 ─────────────────────────────────────── */

export function openOrderSheet(dish, meta = {}) {
  if (!dish) return null;
  if (document.querySelector('.os-root')) return null;

  const sfx = meta.sound || null;
  const shop = shopOf(dish.shopId) || { name: '附近商家', eta: 30, minOrder: 20, rating: 4.6, dist: 2 };
  const dely = makeDelivery();
  const price = priceOf(dish.price);
  const picked = Number(meta.pickedCount || 1);
  const lv = Number(dish.spicy) || 0;
  const spicy = lv > 0 ? '辣度 ' + '●'.repeat(lv) + '○'.repeat(Math.max(0, 3 - lv)) : '不辣';
  const addr0 = loadAddr();

  // 配送方式状态
  const state = {
    mode: 'std',            // std | fast | reserve
    reserve: null,          // { key, label, dayOffset } | null
    reserveDay: 0,
    tab: 'delivery',        // delivery | pickup
  };

  const root = document.createElement('div');
  root.className = 'os-root';
  root.innerHTML = `
    <div class="os-backdrop" data-os-close></div>
    <div class="os-sheet" role="dialog" aria-modal="true" aria-label="下单确认">
      <div class="os-grab" aria-hidden="true"></div>
      <span class="os-demo-tag">演示</span>

      <div class="os-tabs" role="tablist">
        <button class="os-tab is-on" type="button" role="tab" aria-selected="true" data-tab="delivery">外卖配送</button>
        <button class="os-tab" type="button" role="tab" aria-selected="false" data-tab="pickup">到店自取</button>
      </div>

      <div data-pane="delivery">
      <div class="os-card os-addr" data-os-addr>
        <div class="os-addr-view">
          <div class="os-addr-row">
            <strong data-os-addr-text>${esc(addr0.addr)}</strong>
            <span class="os-arrow">›</span>
          </div>
          <div class="os-addr-sub"><span data-os-name-text>${esc(addr0.name)}</span>　<span data-os-tel-text>${esc(addr0.tel)}</span></div>
        </div>
        <div class="os-addr-edit" hidden>
          <label class="os-field"><span>收货地址</span>
            <input name="addr" type="text" maxlength="40" value="${esc(addr0.addr)}" autocomplete="street-address">
          </label>
          <label class="os-field"><span>联系人</span>
            <input name="name" type="text" maxlength="16" value="${esc(addr0.name)}" autocomplete="name">
          </label>
          <label class="os-field"><span>联系方式</span>
            <input name="tel" type="tel" maxlength="20" value="${esc(addr0.tel)}" autocomplete="tel">
          </label>
          <div class="os-addr-actions">
            <button class="os-mini ghost" type="button" data-os-addr-cancel>取消</button>
            <button class="os-mini solid" type="button" data-os-addr-save>保存</button>
          </div>
        </div>
        <div class="os-tip">模拟地址，仅用于演示下单流程，不会产生真实订单</div>
      </div>

      <div class="os-etas">
        <button class="os-eta is-on" type="button" data-mode="std">
          <span class="os-eta-k">标准配送</span>
          <strong class="os-eta-v" data-eta-std>${slot(dely.std)}</strong>
        </button>
        <button class="os-eta" type="button" data-mode="fast">
          <span class="os-eta-k">1对1急送</span>
          <strong class="os-eta-v" data-eta-fast>${slot(dely.fast)}</strong>
        </button>
        <button class="os-eta" type="button" data-mode="reserve">
          <span class="os-eta-k">预约配送</span>
          <strong class="os-eta-v" data-eta-reserve>选择时间</strong>
        </button>
      </div>

      <div class="os-reserve" hidden>
        <div class="os-reserve-days" data-days></div>
        <div class="os-reserve-slots" data-slots></div>
      </div>
      </div>

      <div data-pane="pickup" hidden>
        <div class="os-card os-pick">
          <div class="os-pick-head">
            <strong>${esc(shop.name)}</strong>
            <span class="os-pick-tag">支持自取</span>
          </div>
          <div class="os-pick-line"><span>自取点</span><b>${esc(shop.name)} · 距你 ${esc(shop.dist)}km</b></div>
          <div class="os-pick-line"><span>自取时间</span><b>${hhmm(Date.now() + 20 * 60000)} 起可取</b></div>
          <div class="os-pick-line"><span>预留电话</span><b>+86 ${esc(addr0.tel)}</b></div>
          <label class="os-agree" data-os-agree-row>
            <input type="checkbox" data-os-agree>
            <span>我已阅读并同意《到店自取服务协议》</span>
          </label>
          <div class="os-tip">模拟自取点，仅用于演示流程，不会产生真实订单</div>
        </div>
      </div>

      <div class="os-card">
        <div class="os-shop-row">
          <strong>${esc(shop.name)}</strong>
          <span class="os-shop-meta">★${esc(shop.rating)} · ${esc(shop.dist)}km</span>
        </div>
        <div class="os-goods">
          <img class="os-goods-img" src="assets/dishes/${esc(dish.id)}.png" alt="" draggable="false">
          <div class="os-goods-main">
            <div class="os-goods-name">${esc(dish.name)}</div>
            <div class="os-goods-spec">${esc(dish.cuisine || '')} · ${spicy} · 普通份</div>
            <div class="os-goods-qty">x1</div>
          </div>
          <div class="os-goods-price">${yuan(price)}</div>
        </div>
      </div>

      <div class="os-card os-fees">
        <div class="os-fee"><span>商品原价</span><b>${yuan(price)}</b></div>
        <div class="os-fee"><span>打包费</span><b>${yuan(PACK_FEE)}</b></div>
        <div class="os-fee"><span>用户配送费</span><b data-fee-delivery>${yuan(BASE_DELIVERY)}</b></div>
        <div class="os-fee" data-fee-fast-row hidden><span>1对1急送费</span><b data-fee-fast>${yuan(FAST_EXTRA)}</b></div>
        <div class="os-fee"><span data-fee-discount-k>商家代金券</span><b class="os-minus" data-fee-discount>-${yuan(COUPON)}</b></div>
      </div>

      <div class="os-card os-pay">
        <div class="os-pay-row is-on" data-os-pay="wechat">
          <span class="os-radio is-on"></span>微信支付<i class="os-demo">演示</i>
        </div>
        <div class="os-pay-row" data-os-pay="alipay">
          <span class="os-radio"></span>支付宝支付<i class="os-demo">演示</i>
        </div>
        <div class="os-tip">支付方式仅作视觉呈现，不接入任何真实支付</div>
      </div>

      <div class="os-bar">
        <div class="os-bar-sum">
          <strong data-os-total>${yuan(price + PACK_FEE + BASE_DELIVERY - COUPON)}</strong>
          <span data-os-save>共减 -${yuan(COUPON)}${picked > 1 ? ' · 今日已选 ' + picked + ' 道' : ''}</span>
        </div>
        <button class="os-cta" type="button" data-os-submit>演示下单</button>
      </div>
    </div>
  `;

  document.body.appendChild(root);
  requestAnimationFrame(() => root.classList.add('is-in'));

  const sheet = root.querySelector('.os-sheet');
  const cta = root.querySelector('[data-os-submit]');
  const addrCard = root.querySelector('[data-os-addr]');
  const addrView = root.querySelector('.os-addr-view');
  const addrEdit = root.querySelector('.os-addr-edit');
  const reserveBox = root.querySelector('.os-reserve');
  const daysBox = root.querySelector('[data-days]');
  const slotsBox = root.querySelector('[data-slots]');
  let closed = false;

  /* 费用与合计联动 */
  /* 费用与合计联动（外卖 / 到店两种口径） */
  const extraFast = () => (state.mode === 'fast' ? FAST_EXTRA : 0);
  const isPick = () => state.tab === 'pickup';
  // 到店自取：免配送费，另给 6–8 元自取优惠（按餐价 25% 取，上下限夹住）
  const pickOff = () => Math.min(8, Math.max(6, Math.round(price * 0.25 * 100) / 100));
  const deliveryFee = () => (isPick() ? 0 : BASE_DELIVERY + extraFast());
  const discountOf = () => (isPick() ? pickOff() : COUPON);
  const totalOf = () => Math.max(0, price + PACK_FEE + deliveryFee() - discountOf());
  const refreshMoney = () => {
    const off = discountOf();
    root.querySelector('[data-fee-delivery]').textContent = yuan(isPick() ? 0 : BASE_DELIVERY);
    root.querySelector('[data-fee-fast-row]').hidden = isPick() || state.mode !== 'fast';
    root.querySelector('[data-fee-discount-k]').textContent = isPick() ? '到店自取优惠' : '商家代金券';
    root.querySelector('[data-fee-discount]').textContent = '-' + yuan(off);
    root.querySelector('[data-os-total]').textContent = yuan(totalOf());
    root.querySelector('[data-os-save]').textContent =
      '共减 -' + yuan(off) + (picked > 1 ? ' · 今日已选 ' + picked + ' 道' : '');
  };

  /* 配送方式切换 */
  const setMode = (mode) => {
    state.mode = mode;
    root.querySelectorAll('[data-mode]').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.mode === mode);
    });
    reserveBox.hidden = mode !== 'reserve';
    if (mode === 'reserve') renderReserve();
    refreshMoney();
    if (sfx) sfx.call('click');
  };

  root.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.mode === btn.dataset.mode && btn.dataset.mode !== 'reserve') return;
      setMode(btn.dataset.mode);
    });
  });

  /* 外卖配送 / 到店自取 切换 */
  const setTab = (tab) => {
    state.tab = tab === 'pickup' ? 'pickup' : 'delivery';
    root.querySelectorAll('[data-tab]').forEach((b) => {
      const on = b.dataset.tab === state.tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    root.querySelectorAll('[data-pane]').forEach((p) => {
      p.hidden = p.dataset.pane !== state.tab;
    });
    cta.textContent = state.tab === 'pickup' ? '演示取餐' : '演示下单';
    refreshMoney();
    if (sfx) sfx.call('click');
  };
  root.querySelectorAll('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.tab === state.tab) return;
      setTab(b.dataset.tab);
    });
  });

  /* 预约面板 */
  const renderDays = () => {
    daysBox.innerHTML = [0, 1, 2]
      .map((d) => `<button class="os-day${state.reserveDay === d ? ' is-on' : ''}" type="button" data-day="${d}">${dayLabel(d)}</button>`)
      .join('');
    daysBox.querySelectorAll('[data-day]').forEach((b) => {
      b.addEventListener('click', () => {
        state.reserveDay = Number(b.dataset.day);
        renderDays();
        renderSlots();
        if (sfx) sfx.call('click');
      });
    });
  };

  const renderSlots = () => {
    const list = reserveSlots(state.reserveDay);
    if (!list.length) {
      slotsBox.innerHTML = '<p class="os-slots-empty">今天这个点已经太晚，看看明天吧。</p>';
      return;
    }
    slotsBox.innerHTML = list
      .map((s) => `<button class="os-slot${state.reserve && state.reserve.key === s.key ? ' is-on' : ''}" type="button" data-slot="${s.key}">${s.label}</button>`)
      .join('');
    slotsBox.querySelectorAll('[data-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        const hit = list.find((x) => x.key === b.dataset.slot);
        if (!hit) return;
        state.reserve = hit;
        root.querySelector('[data-eta-reserve]').textContent =
          mmdd(Number(hit.key)) + ' ' + hit.label;
        renderSlots();
        if (sfx) sfx.call('click');
      });
    });
  };

  const renderReserve = () => {
    renderDays();
    renderSlots();
  };

  /* 地址卡编辑 */
  const openAddrEdit = () => {
    addrView.hidden = true;
    addrEdit.hidden = false;
    const first = addrEdit.querySelector('input[name="addr"]');
    if (first) { first.focus(); first.select(); }
  };
  const closeAddrEdit = () => {
    addrEdit.hidden = true;
    addrView.hidden = false;
  };
  addrView.addEventListener('click', () => { openAddrEdit(); if (sfx) sfx.call('click'); });
  root.querySelector('[data-os-addr-cancel]').addEventListener('click', () => { closeAddrEdit(); if (sfx) sfx.call('click'); });
  root.querySelector('[data-os-addr-save]').addEventListener('click', () => {
    const addr = addrEdit.querySelector('input[name="addr"]').value.trim() || DEFAULT_ADDR.addr;
    const name = addrEdit.querySelector('input[name="name"]').value.trim() || DEFAULT_ADDR.name;
    const tel = addrEdit.querySelector('input[name="tel"]').value.trim() || DEFAULT_ADDR.tel;
    saveAddr({ addr, name, tel });
    root.querySelector('[data-os-addr-text]').textContent = addr;
    root.querySelector('[data-os-name-text]').textContent = name;
    root.querySelector('[data-os-tel-text]').textContent = tel;
    closeAddrEdit();
    if (sfx) sfx.call('click');
  });
  addrEdit.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); root.querySelector('[data-os-addr-save]').click(); }
  });

  /* 支付方式切换 */
  root.querySelectorAll('.os-pay-row').forEach((row) => {
    row.addEventListener('click', () => {
      if (row.classList.contains('is-on')) return;
      root.querySelectorAll('.os-pay-row').forEach((r) => {
        r.classList.remove('is-on');
        r.querySelector('.os-radio').classList.remove('is-on');
      });
      row.classList.add('is-on');
      row.querySelector('.os-radio').classList.add('is-on');
      if (sfx) sfx.call('click');
    });
  });

  const remove = () => {
    if (closed) return;
    closed = true;
    root.classList.remove('is-in');
    setTimeout(() => root.remove(), 280);
    document.removeEventListener('keydown', onKey);
    if (typeof meta.onClosed === 'function') meta.onClosed();
  };
  const close = () => remove();
  function onKey(e) { if (e.key === 'Escape') close(); }
  document.addEventListener('keydown', onKey);

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-os-close]')) close();
  });

  refreshMoney();

  /* 下单 → 二维码 → 彩蛋 → 完成 */
  function eggText() {
    const who = (loadAddr().name || '').trim() || '没意思啦';
    return `野生的外卖出现了！感谢大自然的馈赠！它被"${who}"轻松收服了。`;
  }

  function arriveText() {
    if (state.tab === 'pickup') return '到店自取';
    return state.mode === 'reserve' && state.reserve
      ? state.reserve.label
      : slot(state.mode === 'fast' ? dely.fast : dely.std);
  }

  let phase = 'form';

  function onSheetAdvance() {
    if (phase === 'egg') {
      phase = 'done';
      showDone();
    } else if (phase === 'done') {
      close();
    }
  }

  function showQr() {
    phase = 'qr';
    // 二维码里放站点地址，微信/相机扫码都能直接打开 Demo。
    // 换域名时只改这一行即可。
    const SITE_URL = 'https://nyco1d.github.io/lunch-decider/';
    const qr = makeQr(SITE_URL);
    sheet.classList.add('is-done');
    sheet.innerHTML = `
      <div class="os-grab" aria-hidden="true"></div>
      <div class="os-qr">
        <h3 class="os-qr-title">扫一扫，看看这顿饭</h3>
        <div class="os-qr-box">${qr ? qrToHtml(qr) : '<p class="os-qr-fail">二维码画不出来</p>'}</div>
        <button class="os-qr-next" type="button" data-os-qr-next>扫不出来？点这里</button>
      </div>
    `;
    // 不自动跳转；也不绑整块 sheet，避免用户想选中文字时被打断
    sheet.querySelector('[data-os-qr-next]').addEventListener('click', (e) => {
      e.stopPropagation();
      phase = 'egg';
      showEgg();
    });
  }

  function showEgg() {
    sheet.innerHTML = `
      <div class="os-grab" aria-hidden="true"></div>
      <div class="os-egg">
        <img class="os-egg-pic" src="assets/ui/egg.png" alt="" aria-hidden="true" draggable="false">
        <p class="os-egg-text">${esc(eggText())}</p>
        <p class="os-egg-hint">点击任意处继续</p>
      </div>
    `;
    if (sfx) sfx.call('order');
    sheet.addEventListener('click', onSheetAdvance, { once: true });
  }

  function showDone() {
    const arrive = arriveText();
    sheet.innerHTML = `
      <div class="os-grab" aria-hidden="true"></div>
      <div class="os-done">
        <div class="os-done-mark">
          <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
            <path d="M8 21.5 16.4 30 32 12.5" fill="none" stroke="currentColor"
                  stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <h3 class="os-done-title">已记录</h3>
        <p class="os-done-sub">图鉴已点亮 · ${esc(dish.name)}</p>
        <p class="os-done-eta">${esc(shop.name)} · ${state.tab === 'pickup' ? '到店自取，20 分钟后可取' : '预计 ' + esc(arrive) + ' 送达'}</p>
        <button class="os-done-btn" type="button" data-os-close-all>关闭</button>
        <p class="os-done-hint">点击任意处也能关闭</p>
      </div>
    `;

    const mark = sheet.querySelector('.os-done-mark');
    if (mark) {
      const r = mark.getBoundingClientRect();
      requestAnimationFrame(() => burstStars(r.left + r.width / 2, r.top + r.height / 2));
    }

    sheet.querySelector('[data-os-close-all]').addEventListener('click', (e) => {
      e.stopPropagation();
      close();
    });
    sheet.addEventListener('click', onSheetAdvance, { once: true });
    if (typeof meta.onDone === 'function') meta.onDone(dish);
  }

  cta.addEventListener('click', () => {
    if (cta.disabled) return;
    // 到店自取必须先勾选服务协议
    if (state.tab === 'pickup') {
      const box = root.querySelector('[data-os-agree]');
      const row = root.querySelector('[data-os-agree-row]');
      if (!box || !box.checked) {
        if (row) {
          row.classList.add('is-warn');
          setTimeout(() => row.classList.remove('is-warn'), 1200);
          row.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
        if (sfx) sfx.call('click');
        return;
      }
    }
    cta.disabled = true;
    cta.textContent = '处理中…';
    if (sfx) sfx.call('click');
    setTimeout(showQr, 420);
  });

  return { close };
}
