/* 偏好面板：果冻浮层，首屏「点餐单」与右下角「改口味」共用同一套 */

const PREF_KEY = 'lunch-prefs-v1';
const SPICY_LABELS = ['不限', '不辣', '微辣', '中辣', '重辣'];
const SPICY_VALUES = [null, 0, 1, 2, 3];
const CUISINE_OPTS = ['川菜', '湘菜', '粤菜', '鲁菜', '苏菜', '浙菜', '闽菜', '徽菜', '西北菜', '日料', '轻食', '西式简餐', '快餐', '家常菜', '麻辣自选'];
const AVOID_OPTS = ['香菜', '葱', '蒜', '花生', '海鲜', '牛肉', '猪肉', '鸡蛋', '牛奶', '辣椒', '内脏', '菌菇'];
const DEFAULT_PREFS = { spicy: null, cuisines: [], avoids: [], oil: false, staple: true };

export function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    return Object.assign({}, DEFAULT_PREFS, raw);
  } catch {
    return Object.assign({}, DEFAULT_PREFS);
  }
}

export function hasSavedPrefs() {
  try {
    return localStorage.getItem(PREF_KEY) !== null;
  } catch {
    return false;
  }
}

function persist(p) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch {}
}

let panelRoot = null;
let draft = null;
let onSubmitCb = null;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function chipRow(label, active, onTap) {
  const b = el('button', 'lp-chip' + (active ? ' is-on' : ''), label);
  b.type = 'button';
  b.addEventListener('click', () => {
    onTap();
    renderBody();
  });
  return b;
}

function renderBody() {
  const body = panelRoot.querySelector('.lp-body');
  body.innerHTML = '';

  // 辣度
  const s1 = el('section', 'lp-field');
  s1.appendChild(el('h4', 'lp-label', '能接受多辣'));
  const c1 = el('div', 'lp-chips');
  SPICY_LABELS.forEach((lab, i) => {
    const val = SPICY_VALUES[i];
    c1.appendChild(chipRow(lab, draft.spicy === val, () => { draft.spicy = val; }));
  });
  s1.appendChild(c1);
  body.appendChild(s1);

  // 菜系
  const s2 = el('section', 'lp-field');
  s2.appendChild(el('h4', 'lp-label', '想吃的菜系'));
  const c2 = el('div', 'lp-chips');
  CUISINE_OPTS.forEach((name) => {
    const on = draft.cuisines.includes(name);
    c2.appendChild(chipRow(name, on, () => {
      const i = draft.cuisines.indexOf(name);
      if (i > -1) draft.cuisines.splice(i, 1);
      else draft.cuisines.push(name);
    }));
  });
  s2.appendChild(c2);
  body.appendChild(s2);

  // 忌口
  const s3 = el('section', 'lp-field');
  s3.appendChild(el('h4', 'lp-label', '不吃的食材' + (draft.avoids.length ? ` · 已选 ${draft.avoids.length}` : '')));
  const c3 = el('div', 'lp-chips');
  AVOID_OPTS.forEach((name) => {
    const on = draft.avoids.includes(name);
    c3.appendChild(chipRow(name, on, () => {
      const i = draft.avoids.indexOf(name);
      if (i > -1) draft.avoids.splice(i, 1);
      else draft.avoids.push(name);
    }));
  });
  s3.appendChild(c3);
  body.appendChild(s3);

  // 两个软偏好
  const s4 = el('section', 'lp-field');
  s4.appendChild(el('h4', 'lp-label', '两个偏好 · 只影响排序'));
  const toggles = el('div', 'lp-toggles');
  [['oil', '少油少炸'], ['staple', '希望有主食']].forEach(([key, label]) => {
    const b = el('button', 'lp-toggle' + (draft[key] ? ' is-on' : ''), label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(!!draft[key]));
    b.addEventListener('click', () => {
      draft[key] = !draft[key];
      renderBody();
    });
    toggles.appendChild(b);
  });
  s4.appendChild(toggles);
  body.appendChild(s4);
}

export function openPrefsPanel(onSubmit) {
  if (onSubmit) onSubmitCb = onSubmit;
  draft = loadPrefs();

  if (!panelRoot) {
    panelRoot = el('div', 'lp-root');
    panelRoot.innerHTML = `
      <div class="lp-scrim"></div>
      <div class="lp-panel" role="dialog" aria-modal="true" aria-label="设置外卖偏好">
        <div class="lp-grip" aria-hidden="true"></div>
        <div class="lp-head">
          <div>
            <p class="lp-kicker">今天吃什么</p>
            <h3 class="lp-title">先说说你的口味</h3>
          </div>
          <button class="lp-close" type="button" aria-label="关闭">✕</button>
        </div>
        <div class="lp-body"></div>
        <button class="lp-submit" type="button">帮我挑一挑</button>
        <p class="lp-foot">偏好只存在这台设备上，不会上传</p>
      </div>
    `;
    document.body.appendChild(panelRoot);

    panelRoot.querySelector('.lp-close').addEventListener('click', closePrefsPanel);
    panelRoot.querySelector('.lp-scrim').addEventListener('click', closePrefsPanel);
    panelRoot.querySelector('.lp-submit').addEventListener('click', () => {
      persist(draft);
      closePrefsPanel();
      if (onSubmitCb) onSubmitCb(Object.assign({}, draft));
    });
  }

  renderBody();
  requestAnimationFrame(() => panelRoot.classList.add('is-open'));
}

export function closePrefsPanel() {
  if (!panelRoot) return;
  panelRoot.classList.remove('is-open');
}
