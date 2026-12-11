(() => {
  // Insta Video Controls
  // Finds every <video> on instagram.com, wraps its parent,
  // and injects a bottom control bar: play/pause, seek, time,
  // mute/volume, speed, fullscreen. Re-scans as Reels change.
  let enabled = true;
  let autoUnmute = false;
  chrome.storage.sync.get({ enabled: true, autoUnmute: false }, d => {
    enabled = d.enabled;
    autoUnmute = d.autoUnmute;
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.enabled) enabled = changes.enabled.newValue;
    if (changes.autoUnmute) autoUnmute = changes.autoUnmute.newValue;
  });

  const fmt = (s) => {
    if (!isFinite(s)) return '0:00';
    const m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  function attach(video) {
    if (!video || video.dataset.ivcAttached) return;
    // Only real media, not tiny previews
    if (video.videoWidth === 0 && video.duration === 0) {
      // still attach, Instagram loads metadata late - check again later
    }
    video.dataset.ivcAttached = '1';

    const parent = video.parentElement;
    if (!parent) return;
    parent.classList.add('ivc-wrap');

    const bar = document.createElement('div');
    bar.className = 'ivc-bar';
    bar.innerHTML = `
      <button type="button" class="ivc-play" title="Play / Pause">⏸</button>
      <span class="ivc-time">0:00 / 0:00</span>
      <input type="range" class="ivc-seek" min="0" max="100" value="0" step="0.1">
      <button type="button" class="ivc-mute" title="Mute / Unmute">🔊</button>
      <input type="range" class="ivc-volume" min="0" max="1" value="1" step="0.05">
      <button type="button" class="ivc-speed" title="Playback speed">1×</button>
      <button type="button" class="ivc-full" title="Fullscreen">⛶</button>
    `;
    // Don't let clicks on the bar trigger Instagram's own play/mute.
    // FIX: Instagram toggles on pointerdown / touchstart, not just click,
    // so stopping only 'click' + 'mousedown' let it double-toggle and
    // cancel out our play/pause. Block every pointer event that bubbles
    // up from the bar, in bubble phase (after the button's own handler
    // has run at the target, so our controls still work).
    // Also block the same events on each control directly, in case
    // Instagram listens on an intermediate wrapper between bar and parent.
    const block = (e) => { e.stopPropagation(); e.stopImmediatePropagation(); };
    ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup',
     'touchstart', 'touchend', 'contextmenu'].forEach(type => {
      bar.addEventListener(type, block, false);
    });
    // NOTE: do NOT add stopImmediatePropagation on the buttons/inputs
    // themselves - it would kill their own handlers (same-element
    // listeners run in registration order). The bar bubble-block above
    // is enough: every control event bubbles button -> bar -> parent,
    // and it is stopped at the bar before it reaches Instagram's parent.
    parent.appendChild(bar);

    const playBtn = bar.querySelector('.ivc-play');
    const seek = bar.querySelector('.ivc-seek');
    const timeEl = bar.querySelector('.ivc-time');
    const muteBtn = bar.querySelector('.ivc-mute');
    const vol = bar.querySelector('.ivc-volume');
    const speedBtn = bar.querySelector('.ivc-speed');
    const fullBtn = bar.querySelector('.ivc-full');
    const speeds = [1, 1.25, 1.5, 2, 0.5];
    let speedIdx = 0;

    const sync = () => {
      playBtn.textContent = video.paused ? '▶' : '⏸';
      bar.classList.toggle('ivc-paused', video.paused);
      muteBtn.textContent = video.muted || video.volume === 0 ? '🔇' : '🔊';
      vol.value = video.muted ? 0 : video.volume;
      if (video.duration) {
        seek.value = (video.currentTime / video.duration) * 100;
        timeEl.textContent = `${fmt(video.currentTime)} / ${fmt(video.duration)}`;
      }
    };

    playBtn.addEventListener('click', () => {
      // Safety net for the double-toggle: even if Instagram's handler
      // still fires (e.g. it listens in capture phase, before our bar
      // can block it), re-apply the intended state shortly after.
      // That way one click = one toggle, not two that cancel out.
      const wantPaused = !video.paused;
      if (wantPaused) video.pause();
      else video.play().catch(() => {});
      [60, 200].forEach(ms => setTimeout(() => {
        if (video.paused !== wantPaused) {
          if (wantPaused) video.pause();
          else video.play().catch(() => {});
        }
      }, ms));
    });
    seek.addEventListener('input', () => {
      if (video.duration) video.currentTime = (seek.value / 100) * video.duration;
    });
    muteBtn.addEventListener('click', () => {
      const wantMuted = !video.muted;
      video.muted = wantMuted;
      setTimeout(() => { if (video.muted !== wantMuted) video.muted = wantMuted; }, 60);
      sync();
    });
    vol.addEventListener('input', () => {
      video.volume = parseFloat(vol.value);
      video.muted = video.volume === 0;
      sync();
    });
    speedBtn.addEventListener('click', () => {
      speedIdx = (speedIdx + 1) % speeds.length;
      video.playbackRate = speeds[speedIdx];
      speedBtn.textContent = speeds[speedIdx] + '×';
    });
    fullBtn.addEventListener('click', () => {
      const el = parent.closest('article') || parent;
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(() => video.requestFullscreen?.());
    });

    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    video.addEventListener('timeupdate', sync);
    video.addEventListener('loadedmetadata', () => {
      // Auto-unmute is opt-in (popup toggle, off by default):
      // Instagram starts Reels muted, so unmute a new video when it loads.
      if (autoUnmute && video.muted) video.muted = false;
      sync();
    });
    video.addEventListener('volumechange', sync);

    // Show bar briefly when a new Reel appears
    bar.classList.add('ivc-show');
    setTimeout(() => bar.classList.remove('ivc-show'), 2500);
    sync();
  }

  function scan() {
    if (!enabled) return;
    document.querySelectorAll('video').forEach(attach);
  }

  // Keyboard shortcuts for the video currently on screen.
  // Ignored while typing in a comment/search box, or with Ctrl/Cmd/Alt held.
  function activeVideo() {
    const videos = [...document.querySelectorAll('video')].filter(v => {
      const r = v.getBoundingClientRect();
      return r.width > 100 && r.height > 100 && r.bottom > 0 && r.top < innerHeight;
    });
    if (!videos.length) return null;
    // Prefer the one already playing; otherwise the largest visible one.
    return videos.find(v => !v.paused) || videos.sort((a, b) => {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return (rb.width * rb.height) - (ra.width * ra.height);
    })[0];
  }

  document.addEventListener('keydown', (e) => {
    if (!enabled) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' ||
              t.tagName === 'SELECT' || t.isContentEditable)) return;
    const video = activeVideo();
    if (!video) return;
    const clampTime = (s) => {
      if (!video.duration) return;
      video.currentTime = Math.max(0, Math.min(video.duration, s));
    };
    switch (e.key) {
      case ' ':
      case 'k': case 'K':
        e.preventDefault();
        if (video.paused) video.play().catch(() => {});
        else video.pause();
        break;
      case 'j': case 'J': clampTime(video.currentTime - 10); break;
      case 'l': case 'L': clampTime(video.currentTime + 10); break;
      case 'ArrowLeft': e.preventDefault(); clampTime(video.currentTime - 5); break;
      case 'ArrowRight': e.preventDefault(); clampTime(video.currentTime + 5); break;
      case 'ArrowUp':
        e.preventDefault();
        video.muted = false;
        video.volume = Math.min(1, video.volume + 0.1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        video.volume = Math.max(0, video.volume - 0.1);
        video.muted = video.volume === 0;
        break;
      case 'm': case 'M': video.muted = !video.muted; break;
      case 'f': case 'F': {
        const el = video.parentElement?.closest('article') || video.parentElement || video;
        if (document.fullscreenElement) document.exitFullscreen();
        else if (el.requestFullscreen) el.requestFullscreen().catch(() => video.requestFullscreen?.());
        break;
      }
      default: return;
    }
  });

  // Instagram swaps videos without a page reload
  const obs = new MutationObserver(() => scan());
  obs.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(scan, 1500);
  scan();
})();
