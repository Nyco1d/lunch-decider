// 气泡出芽：沿气泡轮廓随机生出小泡，向外漂浮后消散
function initBubbleBudding() {
  const svg = document.querySelector('.stage-bubble-svg');
  if (!svg || !svg.parentElement) return;

  const layer = document.createElement('div');
  layer.className = 'bubble-bubbles';
  layer.setAttribute('aria-hidden', 'true');
  svg.parentElement.appendChild(layer);

  const rnd = (a, b) => a + Math.random() * (b - a);

  // 沿圆角矩形边缘取点（相对气泡盒的百分比）
  function pickEdgePoint() {
    const side = Math.floor(Math.random() * 3); // 只在上、左、右出芽，不从底边冒
    const t = rnd(8, 92);
    const jitter = rnd(-1.6, 1.6);
    if (side === 0) return { x: t, y: 1.5 + jitter, nx: 0, ny: -1 };         // 上
    if (side === 1) return { x: 1.5 + jitter, y: t, nx: -1, ny: 0 };         // 左
    return { x: 98.5 + jitter, y: t, nx: 1, ny: 0 };                          // 右
  }

  function spawn() {
    const p = pickEdgePoint();
    const el = document.createElement('i');
    const size = rnd(10, 26);
    const dist = rnd(40, 120);
    el.className = 'bubble-bubble';
    el.style.left = p.x + '%';
    el.style.top = p.y + '%';
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    el.style.setProperty('--dx', (p.nx * dist + rnd(-10, 10)).toFixed(1) + 'px');
    el.style.setProperty('--dy', (p.ny * dist + rnd(-18, 6)).toFixed(1) + 'px');
    el.style.setProperty('--s', rnd(1.1, 2.0).toFixed(2));
    el.style.animationDuration = rnd(2.2, 3.4).toFixed(2) + 's';
    layer.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  let timer = null;
  function start() {
    if (timer) return;
    timer = setInterval(spawn, 330);
    for (let i = 0; i < 9; i += 1) setTimeout(spawn, i * 120);
  }
  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;
  start();
  reduce.addEventListener?.('change', (e) => (e.matches ? stop() : start()));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else start();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBubbleBudding);
} else {
  initBubbleBudding();
}
