// 全页面组件编辑模式：按 E 开关
// 拖动移动 · 滚轮缩放 · Shift+滚轮旋转 · 点击选中 · 导出 CSS
function initPropEditor() {
  const SEL = [
    '.desk-props .prop',
    '.stage-waiter',
    '.lunch-ticket',
    '.stage-worker',
    '.bottom-chrome',
    '.top-bar',
  ].join(',');

  const nodes = () => Array.from(document.querySelectorAll(SEL)).filter((el) => el.offsetParent !== null || el.classList.contains('prop'));

  let editing = false;
  let selected = null;
  let drag = null;

  const bar = document.createElement('div');
  bar.className = 'prop-edit-bar';
  bar.innerHTML =
    '<span class="peb-hint">编辑模式 · 拖动移动 · 滚轮缩放 · Shift+滚轮旋转</span>' +
    '<span class="peb-readout"></span>' +
    '<button type="button" data-act="dump">导出 CSS</button>' +
    '<button type="button" data-act="reset">还原</button>' +
    '<button type="button" data-act="exit">退出</button>';
  document.body.appendChild(bar);

  const out = document.createElement('textarea');
  out.className = 'prop-edit-out';
  out.readOnly = true;
  document.body.appendChild(out);

  const readout = bar.querySelector('.peb-readout');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function rotOf(el) {
    return parseFloat(el.dataset.rot || '0') || 0;
  }
  function setRot(el, deg) {
    const d = Math.round(deg * 10) / 10;
    el.dataset.rot = String(d);
    el.style.transform = 'rotate(' + d + 'deg)';
  }

  function normalize(el) {
    if (el.dataset.norm === '1') return;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    el.dataset.pos0 = cs.position;
    el.style.position = 'fixed';
    el.style.margin = '0';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.left = ((r.left / innerWidth) * 100).toFixed(2) + '%';
    el.style.top = ((r.top / innerHeight) * 100).toFixed(2) + '%';
    el.style.width = ((r.width / innerWidth) * 100).toFixed(2) + '%';
    el.style.height = 'auto';
    el.style.translate = 'none';
    el.dataset.norm = '1';
    el.dataset.name = Array.from(el.classList).find((c) => c.startsWith('prop-') && c !== 'prop') ||
      (el.classList.contains('stage-waiter') ? 'stage-waiter' :
        el.classList.contains('lunch-ticket') ? 'lunch-ticket' :
          el.classList.contains('stage-worker') ? 'stage-worker' :
            el.classList.contains('bottom-chrome') ? 'bottom-chrome' : 'top-bar');
  }

  function select(el) {
    if (selected) selected.classList.remove('is-selected');
    selected = el;
    if (el) {
      el.classList.add('is-selected');
      updateReadout();
    } else {
      readout.textContent = '';
    }
  }

  function updateReadout() {
    if (!selected) return;
    const l = parseFloat(selected.style.left) || 0;
    const t = parseFloat(selected.style.top) || 0;
    const w = parseFloat(selected.style.width) || 0;
    readout.textContent = selected.dataset.name + ' · X ' + l.toFixed(1) + '% Y ' + t.toFixed(1) + '% W ' + w.toFixed(1) + '% R ' + rotOf(selected) + '°';
  }

  function enter() {
    editing = true;
    document.body.classList.add('prop-editing');
    nodes().forEach(normalize);
    bar.querySelector('.peb-hint').textContent = '编辑模式 · 拖动移动 · 滚轮缩放 · Shift+滚轮旋转';
  }

  function exit() {
    editing = false;
    drag = null;
    document.body.classList.remove('prop-editing');
    out.classList.remove('on');
    if (selected) selected.classList.remove('is-selected');
    selected = null;
  }

  function dump() {
    const lines = nodes().map((el) => {
      const n = el.dataset.name;
      const l = parseFloat(el.style.left) || 0;
      const t = parseFloat(el.style.top) || 0;
      const w = parseFloat(el.style.width) || 0;
      const r = rotOf(el);
      return '.' + n + ' { left: ' + l.toFixed(1) + '%; top: ' + t.toFixed(1) + '%; width: ' + w.toFixed(1) + '%;' + (r ? ' transform: rotate(' + r + 'deg);' : '') + ' }';
    });
    out.value = lines.join('\n');
    out.classList.add('on');
    out.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    bar.querySelector('.peb-hint').textContent = '已生成并尝试复制';
  }

  function reset() {
    nodes().forEach((el) => {
      ['left', 'top', 'width', 'transform', 'translate', 'position', 'margin'].forEach((k) => { el.style[k] = ''; });
      delete el.dataset.norm;
      delete el.dataset.rot;
    });
    select(null);
    bar.querySelector('.peb-hint').textContent = '已还原';
  }

  document.addEventListener('pointerdown', (e) => {
    if (!editing) return;
    const el = e.target.closest(SEL);
    if (!el) { select(null); return; }
    select(el);
    if (e.button !== 0) return;
    const r = el.getBoundingClientRect();
    drag = { el, sx: e.clientX, sy: e.clientY, l: r.left, t: r.top, moved: false };
    el.classList.add('is-dragging');
  }, true);

  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    drag.moved = true;
    e.preventDefault();
    drag.el.style.left = ((drag.l + dx) / innerWidth * 100).toFixed(2) + '%';
    drag.el.style.top = ((drag.t + dy) / innerHeight * 100).toFixed(2) + '%';
    updateReadout();
  }, true);

  document.addEventListener('pointerup', () => {
    if (drag) {
      drag.el.classList.remove('is-dragging');
      drag = null;
    }
  }, true);

  document.addEventListener('wheel', (e) => {
    if (!editing) return;
    const el = e.target.closest(SEL);
    if (!el) return;
    e.preventDefault();
    if (e.shiftKey) {
      setRot(el, rotOf(el) + (e.deltaY > 0 ? -2 : 2));
    } else {
      const cur = parseFloat(el.style.width) || (el.getBoundingClientRect().width / innerWidth) * 100;
      el.style.width = clamp(cur + (e.deltaY > 0 ? -0.5 : 0.5), 0.5, 60).toFixed(2) + '%';
    }
    if (el === selected) updateReadout();
  }, { passive: false, capture: true });

  bar.addEventListener('click', (e) => {
    const act = e.target.dataset.act;
    if (act === 'dump') dump();
    if (act === 'reset') reset();
    if (act === 'exit') exit();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'e' || e.key === 'E') { editing ? exit() : enter(); }
    if (e.key === 'Escape') { editing ? exit() : null; }
    if (!editing || !selected) return;
    const step = e.shiftKey ? 2 : 0.5;
    let handled = true;
    if (e.key === 'ArrowLeft') selected.style.left = (parseFloat(selected.style.left) - 0.3).toFixed(2) + '%';
    else if (e.key === 'ArrowRight') selected.style.left = (parseFloat(selected.style.left) + 0.3).toFixed(2) + '%';
    else if (e.key === 'ArrowUp') selected.style.top = (parseFloat(selected.style.top) - 0.3).toFixed(2) + '%';
    else if (e.key === 'ArrowDown') selected.style.top = (parseFloat(selected.style.top) + 0.3).toFixed(2) + '%';
    else if (e.key === '[') setRot(selected, rotOf(selected) - step);
    else if (e.key === ']') setRot(selected, rotOf(selected) + step);
    else handled = false;
    if (handled) { e.preventDefault(); updateReadout(); }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPropEditor);
} else {
  initPropEditor();
}
