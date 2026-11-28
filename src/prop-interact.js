// 便利贴：每个道具配一句上班族的小故事。不喊口号，只写工位上真实发生的那种事。
const STORY = {
  keyboard: 'F5 键的漆最先磨掉。不是刷新页面，是刷新「再撑五分钟就下班」这个念头。',
  mug: '入职那天买的马克杯，印着「元气满满」。现在字掉了大半，只剩「气」。',
  alarm: '七个闹钟，最后一个响的时候人已经在地铁上了。早饭是站台上灌下去的那口豆浆。',
  bottle: '保温杯里泡枸杞，被笑了一整年。今年笑我的人，杯子里的枸杞比我放得还多。',
  board: '公告栏上那张团建通知，日期是上周三。没人撕，也没人真去过。',
  clock: '十一点五十，全组同时开始假装盯着屏幕。十二点整，走廊里响起一片椅子腿刮地的声音。',
  printer: '打印机一卡纸，全办公室会一起看向最近的实习生。他愣了两秒，然后很熟练地打开盖子。',
  phone: '座机响第一声没人接，第二声也没人。然后它就不响了。第二天行政发邮件问：昨天为什么没人接电话。',
  umbrella: '工位底下常年塞着一把伞。带伞的日子大晴天，忘带的日子下暴雨。它后来成了团建合影的道具。',
  glasses: '摘下眼镜看屏幕反而舒服一点。这是第三年。',
  tissuebox: '纸巾盒见底的时候，总有人默默从抽屉里拿一包放过来。没人说话，都懂。',
  plant: '这盆绿植是这里活得最久的。三任主人走了它还在。',
  _default: '中午这半小时，大概是一天里唯一不用回消息的时候。',
};

// 组件交互：悬停 3D 倾斜 + 点击飞到中央并可拖拽翻转（编辑模式下让位）

// 悬停碰撞粒子：组件撒星星（白/黄），人物撒爱心（白/红）
function burstParticles(el, kind) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'pe ' + (kind === 'heart' ? 'pe-heart' : 'pe-star') + (i % 2 ? ' alt' : '');
    p.style.left = (r.left + Math.random() * r.width) + 'px';
    p.style.top = (r.top + Math.random() * r.height) + 'px';
    p.style.setProperty('--dx', (Math.random() * 64 - 32).toFixed(1) + 'px');
    p.style.setProperty('--dy', (-38 - Math.random() * 42).toFixed(1) + 'px');
    p.style.setProperty('--rot', (Math.random() * 120 - 60).toFixed(0) + 'deg');
    p.style.animationDelay = (Math.random() * 0.16).toFixed(2) + 's';
    document.body.appendChild(p);
    window.setTimeout(() => p.remove(), 1200);
  }
}

function initPropInteract() {
  const props = Array.from(document.querySelectorAll('.desk-props .prop, .stage-worker, .stage-waiter'));
  if (!props.length) return;

  const editing = () => document.body.classList.contains('prop-editing');

  function baseRotate(el) {
    const m = getComputedStyle(el).transform;
    if (!m || m === 'none') return 0;
    const nums = m.match(/matrix\(([^)]+)\)/);
    if (!nums) return 0;
    const v = nums[1].split(',').map(Number);
    return (Math.atan2(v[1], v[0]) * 180) / Math.PI;
  }

  const light = document.createElement('div');
  light.className = 'prop-lightbox';
  light.innerHTML =
    '<div class="pl-stage"><img alt="" draggable="false"></div>' +
    '<div class="pl-note" hidden><i class="pl-tape"></i><p class="pl-text"></p></div>' +
    '<span class="pl-close">拖动可翻转 · 点击任意处关闭</span>';
  document.body.appendChild(light);
  const stage = light.querySelector('.pl-stage');
  const img = light.querySelector('img');
  const note = light.querySelector('.pl-note');
  const noteText = light.querySelector('.pl-text');

  let open = false;
  let drag = null;
  let dragMoved = false;

  function closeLight() {
    if (!open) return;
    open = false;
    light.classList.remove('on');
    note.hidden = true;
    stage.style.transform = '';
    img.style.transition = '';
    img.style.transform = '';
  }

  light.addEventListener('click', () => {
    if (dragMoved) { dragMoved = false; return; }
    closeLight();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLight();
  });

  function openLight(el) {
    if (open) return;
    const r = el.getBoundingClientRect();
    const src = el.currentSrc || el.src;
    img.src = src;
    light.classList.add('on');
    open = true;

    // 便利贴：按道具 class 取对应的小故事，取不到就落回通用那句
    const key = ((el.className || '').match(/prop-([a-z]+)/) || [])[1] || '';
    noteText.textContent = STORY[key] || STORY._default;
    note.hidden = false;

    const target = Math.min(window.innerWidth * 0.6, window.innerHeight * 0.68 * (r.width / r.height), 720);
    const dx = r.left + r.width / 2 - window.innerWidth / 2;
    const dy = r.top + r.height / 2 - window.innerHeight / 2;
    const sc = r.width / target;

    img.style.transition = 'none';
    img.style.transformOrigin = '50% 50%';
    img.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sc + ') rotate(' + baseRotate(el) + 'deg)';

    requestAnimationFrame(() => {
      img.style.transition = 'transform .52s cubic-bezier(.18,1.08,.34,1)';
      img.style.transform = 'translate(0,0) scale(1) rotate(0deg)';
    });
  }

  // 灯箱内拖拽翻转
  img.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    drag = { x: e.clientX, y: e.clientY, rx: 0, ry: 0 };
    dragMoved = false;
    light.classList.add('is-dragging');
    img.style.transition = 'transform .12s linear';
    try { img.setPointerCapture(e.pointerId); } catch {}
  });
  let dragRaf = 0;
  img.addEventListener('pointermove', (e) => {
    if (!drag) return;
    e.stopPropagation();
    drag.ry = Math.max(-42, Math.min(42, (e.clientX - drag.x) * 0.28));
    drag.rx = Math.max(-32, Math.min(32, -(e.clientY - drag.y) * 0.22));
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) dragMoved = true;
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(() => {
      dragRaf = 0;
      if (!drag) return;
      img.style.transform =
        'perspective(900px) rotateX(' + drag.rx.toFixed(2) + 'deg) rotateY(' + drag.ry.toFixed(2) + 'deg) scale(1)';
    });
  });
  const endDrag = () => {
    if (!drag) return;
    drag = null;
    light.classList.remove('is-dragging');
    img.style.transition = 'transform .5s cubic-bezier(.22,1.1,.36,1)';
    img.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
  };
  img.addEventListener('pointerup', endDrag);
  img.addEventListener('pointercancel', endDrag);
  img.addEventListener('pointerleave', endDrag);

  props.forEach((el) => {
    let rot = 0;

    const kind = el.classList.contains('stage-worker') || el.classList.contains('stage-waiter') ? 'heart' : 'star';
    el.addEventListener('pointerenter', () => {
      rot = baseRotate(el);
      if (!editing()) burstParticles(el, kind);
    });

    el.addEventListener('pointermove', (e) => {
      if (editing()) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      const rx = (-py * 26).toFixed(1);
      const ry = (px * 30).toFixed(1);
      el.classList.add('is-tilting');
      el.style.transform =
        'perspective(520px) rotate(' + rot.toFixed(1) + 'deg) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) scale(1.14) translateZ(30px)';
    });

    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-tilting');
      el.style.transform = '';
    });

    el.addEventListener('click', (e) => {
      if (editing()) return;
      e.preventDefault();
      e.stopPropagation();
      openLight(el);
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPropInteract);
} else {
  initPropInteract();
}
