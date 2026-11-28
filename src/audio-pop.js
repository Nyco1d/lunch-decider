// 音频设置：音效开关 + 本地音乐上传/播放/进度/音量
function initAudioPop() {
  const pop = document.getElementById('audioPop');
  const openBtn = document.getElementById('muteBtn');
  if (!pop || !openBtn) return;

  const muteBtn = document.getElementById('apMute');
  const fileInput = document.getElementById('apFile');
  const pickBtn = document.getElementById('apPick');
  const musicBox = document.getElementById('apMusic');
  const nameEl = document.getElementById('apName');
  const seek = document.getElementById('apSeek');
  const playBtn = document.getElementById('apPlay');
  const vol = document.getElementById('apVol');

  const audio = new Audio();
  audio.loop = true;
  audio.volume = 0.62;
  let loaded = false;
  let seeking = false;

  function open() {
    pop.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
  }
  function close() {
    pop.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
  }

  openBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (pop.hidden) open(); else close();
  });
  document.addEventListener('click', (e) => {
    if (!pop.hidden && !pop.contains(e.target) && e.target !== openBtn) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) close();
  });

  // 音效开关（接管原静音按钮的状态）
  let muted = false;
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '关' : '开';
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.classList.toggle('is-off', muted);
    document.documentElement.classList.toggle('is-audio-muted', muted);
    window.__soundMuted = muted;
  });

  // 选文件
  pickBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;
    audio.src = URL.createObjectURL(f);
    nameEl.textContent = f.name.replace(/\.[^.]+$/, '');
    musicBox.hidden = false;
    loaded = true;
    audio.play().then(() => {
      playBtn.textContent = '暂停';
    }).catch(() => {
      playBtn.textContent = '播放';
    });
  });

  playBtn.addEventListener('click', () => {
    if (!loaded) return;
    if (audio.paused) {
      audio.play().then(() => { playBtn.textContent = '暂停'; }).catch(() => {});
    } else {
      audio.pause();
      playBtn.textContent = '播放';
    }
  });

  audio.addEventListener('timeupdate', () => {
    if (seeking || !audio.duration || !isFinite(audio.duration)) return;
    seek.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
  });
  seek.addEventListener('input', () => { seeking = true; });
  seek.addEventListener('change', () => {
    if (audio.duration && isFinite(audio.duration)) {
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
    }
    seeking = false;
  });

  vol.addEventListener('input', () => {
    audio.volume = Math.max(0, Math.min(1, Number(vol.value) / 100));
  });

  audio.addEventListener('ended', () => { playBtn.textContent = '播放'; });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAudioPop);
} else {
  initAudioPop();
}
