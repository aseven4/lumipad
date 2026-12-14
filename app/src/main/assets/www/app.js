(() => {
  'use strict';

  const STORAGE_KEY = 'lumipad_state_v1';
  const TIP_DISMISSED_KEY = 'lumipad_tip_dismissed_v1';

  const nativeBridge = (
    window.LumiPadNative &&
    typeof window.LumiPadNative.isNativeApp === 'function' &&
    window.LumiPadNative.isNativeApp()
  )
    ? window.LumiPadNative
    : null;

  const WHITE_PRESETS = [
    { id: 'daylight', name: '自然日光', sub: '户外真实妆效', kelvin: 5500, tint: 6, brightness: 100 },
    { id: 'video', name: '视频显气色', sub: '会议柔和提亮', kelvin: 4800, tint: 18, brightness: 95 },
    { id: 'office', name: '办公室冷光', sub: '写字楼防发灰', kelvin: 6200, tint: 4, brightness: 90 },
    { id: 'evening', name: '晚间室内', sub: '居家自然暖光', kelvin: 4100, tint: 8, brightness: 85 },
    { id: 'dining', name: '餐厅暖光', sub: '约会暖调检查', kelvin: 3100, tint: 10, brightness: 80 }
  ];

  const COLOR_PRESETS = [
    { id: 'peach', name: '蜜桃嫩肤', sub: '显白元气', h: 14, s: 26, brightness: 100 },
    { id: 'apricot', name: '奶油杏色', sub: '温柔清透', h: 34, s: 28, brightness: 96 },
    { id: 'sunset', name: '日落橘光', sub: '暖调氛围', h: 22, s: 72, brightness: 100 },
    { id: 'moonlight', name: '冷调月光', sub: '清冷质感', h: 212, s: 28, brightness: 95 },
    { id: 'rose', name: '微醺玫瑰', sub: '绯红浪漫', h: 342, s: 48, brightness: 95 },
    { id: 'cyber', name: '赛博粉紫', sub: '霓虹人像', h: 295, s: 78, brightness: 92 }
  ];

  const DUAL_PRESETS = [
    {
      id: 'cinema',
      name: '冷暖电影',
      a: { h: 28, s: 76 },
      b: { h: 202, s: 74 },
      angle: 90,
      softness: 55,
      brightness: 100
    },
    {
      id: 'afterglow',
      name: '落日余晖',
      a: { h: 345, s: 58 },
      b: { h: 32, s: 82 },
      angle: 135,
      softness: 65,
      brightness: 100
    },
    {
      id: 'soft-peach',
      name: '柔光蜜桃',
      a: { h: 36, s: 14 },
      b: { h: 352, s: 34 },
      angle: 90,
      softness: 75,
      brightness: 100
    },
    {
      id: 'neon',
      name: '赛博霓虹',
      a: { h: 318, s: 86 },
      b: { h: 192, s: 88 },
      angle: 90,
      softness: 45,
      brightness: 95
    },
    {
      id: 'forest',
      name: '森林晨雾',
      a: { h: 162, s: 46 },
      b: { h: 42, s: 24 },
      angle: 45,
      softness: 70,
      brightness: 95
    },
    {
      id: 'galaxy',
      name: '紫夜星河',
      a: { h: 272, s: 68 },
      b: { h: 216, s: 76 },
      angle: 135,
      softness: 60,
      brightness: 92
    }
  ];

  const DEFAULT_STATE = {
    mode: 'white',
    wakeLockWanted: true,
    white: {
      kelvin: 5500,
      tint: 6,
      brightness: 100,
      presetId: 'daylight'
    },
    color: {
      h: 14,
      s: 26,
      brightness: 100,
      presetId: 'peach'
    },
    dual: {
      a: { h: 28, s: 76 },
      b: { h: 202, s: 74 },
      angle: 90,
      softness: 55,
      brightness: 100,
      activeZone: 'a',
      presetId: 'cinema'
    }
  };

  let state = loadState();
  if (nativeBridge && typeof nativeBridge.getKeepScreenOn === 'function') {
    state.wakeLockWanted = Boolean(nativeBridge.getKeepScreenOn());
  }

  let isCollapsed = false;
  let toastTimer = null;
  let wakeLockSentinel = null;
  let wakeLockUnsupported = false;
  let fallbackVideo = null;

  // DOM References
  const canvas = document.getElementById('light-canvas');
  const dock = document.getElementById('hud-dock');
  const brandDot = document.getElementById('brand-dot');
  const toast = document.getElementById('collapse-toast');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  const wakeBtn = document.getElementById('wake-btn');
  const wakeLabel = document.getElementById('wake-label');
  const fullscreenBtn = document.getElementById('fullscreen-btn');
  const collapseBtn = document.getElementById('collapse-btn');

  const modeTabs = Array.from(document.querySelectorAll('.mode-tab'));
  const modePanels = {
    white: document.getElementById('panel-white'),
    color: document.getElementById('panel-color'),
    dual: document.getElementById('panel-dual')
  };

  // White controls
  const whitePresetsEl = document.getElementById('white-presets');
  const whiteBrightnessInput = document.getElementById('white-brightness');
  const whiteKelvinInput = document.getElementById('white-kelvin');
  const whiteTintInput = document.getElementById('white-tint');
  const whiteBrightnessVal = document.getElementById('white-brightness-val');
  const whiteKelvinVal = document.getElementById('white-kelvin-val');
  const whiteTintVal = document.getElementById('white-tint-val');

  // Color controls
  const colorPresetsEl = document.getElementById('color-presets');
  const colorHueInput = document.getElementById('color-hue');
  const colorSatInput = document.getElementById('color-sat');
  const colorBrightnessInput = document.getElementById('color-brightness');
  const colorHueVal = document.getElementById('color-hue-val');
  const colorSatVal = document.getElementById('color-sat-val');
  const colorBrightnessVal = document.getElementById('color-brightness-val');

  // Dual controls
  const dualPresetsEl = document.getElementById('dual-presets');
  const zoneABtn = document.getElementById('zone-a-btn');
  const zoneBBtn = document.getElementById('zone-b-btn');
  const zoneAPreview = document.getElementById('zone-a-preview');
  const zoneBPreview = document.getElementById('zone-b-preview');
  const zoneADetail = document.getElementById('zone-a-detail');
  const zoneBDetail = document.getElementById('zone-b-detail');
  const swapZonesBtn = document.getElementById('swap-zones-btn');
  const dirButtons = Array.from(document.querySelectorAll('.dir-btn'));
  const dualHueInput = document.getElementById('dual-hue');
  const dualSatInput = document.getElementById('dual-sat');
  const dualSoftnessInput = document.getElementById('dual-softness');
  const dualBrightnessInput = document.getElementById('dual-brightness');
  const dualHueVal = document.getElementById('dual-hue-val');
  const dualSatVal = document.getElementById('dual-sat-val');
  const dualSoftnessVal = document.getElementById('dual-softness-val');
  const dualBrightnessVal = document.getElementById('dual-brightness-val');

  // Brightness tip
  const brightnessTip = document.getElementById('brightness-tip');
  const tipCloseBtn = document.getElementById('tip-close-btn');

  // --- Color Math ---

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function brightnessScale(brightness) {
    const b = clamp(brightness, 5, 100);
    return 0.08 + 0.92 * Math.pow(b / 100, 1.35);
  }

  function kelvinToBaseRgb(kelvin) {
    const temp = clamp(kelvin, 2500, 7000) / 100;
    let r, g, b;

    if (temp <= 66) {
      r = 255;
      g = 99.4708025861 * Math.log(temp) - 161.1195681661;
      if (temp <= 19) {
        b = 0;
      } else {
        b = 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
      }
    } else {
      r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
      g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
      b = 255;
    }

    return [
      clamp(r, 0, 255),
      clamp(g, 0, 255),
      clamp(b, 0, 255)
    ];
  }

  function applyLcdSkinTint(rgb, tint) {
    let [r, g, b] = rgb;
    const t = clamp(tint, -50, 50) / 50;

    if (t > 0) {
      r = Math.min(255, r + t * 18);
      g = Math.max(0, g * (1 - t * 0.14));
      b = Math.max(0, b * (1 - t * 0.06));
    } else if (t < 0) {
      const k = -t;
      r = Math.max(0, r * (1 - k * 0.14));
      g = Math.min(255, g + k * 8);
      b = Math.min(255, b + k * 12);
    }

    const peak = Math.max(r, g, b, 1);
    const norm = 255 / peak;
    return [r * norm, g * norm, b * norm];
  }

  function hsvToBaseRgb(h, s) {
    const hue = ((h % 360) + 360) % 360;
    const sat = clamp(s, 0, 100) / 100;
    if (sat === 0) return [255, 255, 255];

    const c = sat;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = 1 - c;

    let rp = 0, gp = 0, bp = 0;
    if (hue < 60) { rp = c; gp = x; bp = 0; }
    else if (hue < 120) { rp = x; gp = c; bp = 0; }
    else if (hue < 180) { rp = 0; gp = c; bp = x; }
    else if (hue < 240) { rp = 0; gp = x; bp = c; }
    else if (hue < 300) { rp = x; gp = 0; bp = c; }
    else { rp = c; gp = 0; bp = x; }

    return [
      (rp + m) * 255,
      (gp + m) * 255,
      (bp + m) * 255
    ];
  }

  function scaleRgb(rgb, brightness) {
    const s = brightnessScale(brightness);
    return [
      Math.round(clamp(rgb[0] * s, 0, 255)),
      Math.round(clamp(rgb[1] * s, 0, 255)),
      Math.round(clamp(rgb[2] * s, 0, 255))
    ];
  }

  function rgbToHex(rgb) {
    return '#' + rgb
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
      .join('');
  }

  function rgbToCss(rgb) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  }

  function whiteRgb(kelvin, tint, brightness) {
    const base = applyLcdSkinTint(kelvinToBaseRgb(kelvin), tint);
    return scaleRgb(base, brightness);
  }

  function colorRgb(h, s, brightness) {
    return scaleRgb(hsvToBaseRgb(h, s), brightness);
  }

  // --- Persistence ---

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneFallback(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        mode: ['white', 'color', 'dual'].includes(parsed.mode) ? parsed.mode : DEFAULT_STATE.mode,
        wakeLockWanted: typeof parsed.wakeLockWanted === 'boolean' ? parsed.wakeLockWanted : true,
        white: {
          kelvin: clamp(Number(parsed.white?.kelvin ?? DEFAULT_STATE.white.kelvin), 2500, 7000),
          tint: clamp(Number(parsed.white?.tint ?? DEFAULT_STATE.white.tint), -50, 50),
          brightness: clamp(Number(parsed.white?.brightness ?? DEFAULT_STATE.white.brightness), 5, 100),
          presetId: parsed.white?.presetId ?? DEFAULT_STATE.white.presetId
        },
        color: {
          h: clamp(Number(parsed.color?.h ?? DEFAULT_STATE.color.h), 0, 360),
          s: clamp(Number(parsed.color?.s ?? DEFAULT_STATE.color.s), 0, 100),
          brightness: clamp(Number(parsed.color?.brightness ?? DEFAULT_STATE.color.brightness), 5, 100),
          presetId: parsed.color?.presetId ?? DEFAULT_STATE.color.presetId
        },
        dual: {
          a: {
            h: clamp(Number(parsed.dual?.a?.h ?? DEFAULT_STATE.dual.a.h), 0, 360),
            s: clamp(Number(parsed.dual?.a?.s ?? DEFAULT_STATE.dual.a.s), 0, 100)
          },
          b: {
            h: clamp(Number(parsed.dual?.b?.h ?? DEFAULT_STATE.dual.b.h), 0, 360),
            s: clamp(Number(parsed.dual?.b?.s ?? DEFAULT_STATE.dual.b.s), 0, 100)
          },
          angle: [45, 90, 135, 180].includes(Number(parsed.dual?.angle)) ? Number(parsed.dual.angle) : 90,
          softness: clamp(Number(parsed.dual?.softness ?? DEFAULT_STATE.dual.softness), 0, 100),
          brightness: clamp(Number(parsed.dual?.brightness ?? DEFAULT_STATE.dual.brightness), 5, 100),
          activeZone: parsed.dual?.activeZone === 'b' ? 'b' : 'a',
          presetId: parsed.dual?.presetId ?? DEFAULT_STATE.dual.presetId
        }
      };
    } catch {
      return structuredCloneFallback(DEFAULT_STATE);
    }
  }

  function structuredCloneFallback(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // --- Preset Rendering ---

  function buildPresets() {
    whitePresetsEl.innerHTML = WHITE_PRESETS.map((p) => {
      const swatch = rgbToCss(whiteRgb(p.kelvin, p.tint, 100));
      return `
        <button type="button" class="preset-chip" data-preset="${p.id}">
          <span class="preset-swatch" style="background:${swatch}"></span>
          <span class="preset-text">
            <span class="preset-name">${p.name}</span>
            <span class="preset-sub">${p.sub}</span>
          </span>
        </button>
      `;
    }).join('');

    colorPresetsEl.innerHTML = COLOR_PRESETS.map((p) => {
      const swatch = rgbToCss(colorRgb(p.h, p.s, 100));
      return `
        <button type="button" class="preset-chip" data-preset="${p.id}">
          <span class="preset-swatch" style="background:${swatch}"></span>
          <span class="preset-text">
            <span class="preset-name">${p.name}</span>
            <span class="preset-sub">${p.sub}</span>
          </span>
        </button>
      `;
    }).join('');

    dualPresetsEl.innerHTML = DUAL_PRESETS.map((p) => {
      const cA = rgbToCss(colorRgb(p.a.h, p.a.s, 100));
      const cB = rgbToCss(colorRgb(p.b.h, p.b.s, 100));
      return `
        <button type="button" class="preset-chip" data-preset="${p.id}">
          <span class="preset-swatch" style="background:linear-gradient(${p.angle}deg, ${cA}, ${cB})"></span>
          <span class="preset-text">
            <span class="preset-name">${p.name}</span>
          </span>
        </button>
      `;
    }).join('');
  }

  // --- UI & Light Rendering ---

  function formatTint(tint) {
    if (tint > 0) return `+${tint} 粉润`;
    if (tint < 0) return `${tint} 清冷`;
    return '0 标准';
  }

  function updateSatTrack(inputEl, h) {
    const pureHue = rgbToCss(hsvToBaseRgb(h, 100));
    inputEl.style.background = `linear-gradient(90deg, #ffffff 0%, ${pureHue} 100%)`;
  }

  function render() {
    modeTabs.forEach((tab) => {
      const active = tab.dataset.mode === state.mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    Object.entries(modePanels).forEach(([key, panel]) => {
      panel.classList.toggle('active', key === state.mode);
    });

    // White UI
    whiteBrightnessInput.value = String(state.white.brightness);
    whiteKelvinInput.value = String(state.white.kelvin);
    whiteTintInput.value = String(state.white.tint);
    whiteBrightnessVal.textContent = `${state.white.brightness}%`;
    whiteKelvinVal.textContent = `${state.white.kelvin}K`;
    whiteTintVal.textContent = formatTint(state.white.tint);
    syncActivePreset(whitePresetsEl, state.white.presetId);

    // Color UI
    colorHueInput.value = String(state.color.h);
    colorSatInput.value = String(state.color.s);
    colorBrightnessInput.value = String(state.color.brightness);
    colorHueVal.textContent = `${state.color.h}°`;
    colorSatVal.textContent = `${state.color.s}%`;
    colorBrightnessVal.textContent = `${state.color.brightness}%`;
    updateSatTrack(colorSatInput, state.color.h);
    syncActivePreset(colorPresetsEl, state.color.presetId);

    // Dual UI
    const zoneA = state.dual.a;
    const zoneB = state.dual.b;
    const activeZoneData = state.dual[state.dual.activeZone];

    zoneABtn.classList.toggle('active', state.dual.activeZone === 'a');
    zoneBBtn.classList.toggle('active', state.dual.activeZone === 'b');
    zoneAPreview.style.background = rgbToCss(colorRgb(zoneA.h, zoneA.s, 100));
    zoneBPreview.style.background = rgbToCss(colorRgb(zoneB.h, zoneB.s, 100));
    zoneADetail.textContent = `${zoneA.h}° · ${zoneA.s}%`;
    zoneBDetail.textContent = `${zoneB.h}° · ${zoneB.s}%`;

    dirButtons.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.angle) === state.dual.angle);
    });

    dualHueInput.value = String(activeZoneData.h);
    dualSatInput.value = String(activeZoneData.s);
    dualSoftnessInput.value = String(state.dual.softness);
    dualBrightnessInput.value = String(state.dual.brightness);
    dualHueVal.textContent = `${activeZoneData.h}°`;
    dualSatVal.textContent = `${activeZoneData.s}%`;
    dualSoftnessVal.textContent = `${state.dual.softness}%`;
    dualBrightnessVal.textContent = `${state.dual.brightness}%`;
    updateSatTrack(dualSatInput, activeZoneData.h);
    syncActivePreset(dualPresetsEl, state.dual.presetId);

    // Canvas & Theme Color
    if (state.mode === 'white') {
      const rgb = whiteRgb(state.white.kelvin, state.white.tint, state.white.brightness);
      const css = rgbToCss(rgb);
      canvas.style.background = css;
      brandDot.style.background = css;
      updateThemeColor(rgbToHex(rgb));
    } else if (state.mode === 'color') {
      const rgb = colorRgb(state.color.h, state.color.s, state.color.brightness);
      const css = rgbToCss(rgb);
      canvas.style.background = css;
      brandDot.style.background = css;
      updateThemeColor(rgbToHex(rgb));
    } else {
      const rgbA = colorRgb(zoneA.h, zoneA.s, state.dual.brightness);
      const rgbB = colorRgb(zoneB.h, zoneB.s, state.dual.brightness);
      const cssA = rgbToCss(rgbA);
      const cssB = rgbToCss(rgbB);
      const stopA = 50 - state.dual.softness * 0.5;
      const stopB = 50 + state.dual.softness * 0.5;
      const gradient = `linear-gradient(${state.dual.angle}deg, ${cssA} ${stopA}%, ${cssB} ${stopB}%)`;
      canvas.style.background = gradient;
      brandDot.style.background = gradient;
      const avgRgb = [
        Math.round((rgbA[0] + rgbB[0]) / 2),
        Math.round((rgbA[1] + rgbB[1]) / 2),
        Math.round((rgbA[2] + rgbB[2]) / 2)
      ];
      updateThemeColor(rgbToHex(avgRgb));
    }

    renderWakeBtn();
  }

  function syncActivePreset(container, activeId) {
    const chips = container.querySelectorAll('.preset-chip');
    chips.forEach((chip) => {
      chip.classList.toggle('active', Boolean(activeId) && chip.dataset.preset === activeId);
    });
  }

  function updateThemeColor(hex) {
    if (themeMeta && themeMeta.getAttribute('content') !== hex) {
      themeMeta.setAttribute('content', hex);
    }
  }

  // --- Collapse / Expand Pure Light Mode ---

  function setCollapsed(nextCollapsed) {
    isCollapsed = nextCollapsed;
    dock.classList.toggle('collapsed', isCollapsed);

    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }

    if (isCollapsed) {
      toast.classList.add('visible');
      toastTimer = setTimeout(() => {
        toast.classList.remove('visible');
      }, 2000);
    } else {
      toast.classList.remove('visible');
    }
  }

  // --- Wake Lock & Native Hardware Bridge ---

  function renderWakeBtn() {
    if (nativeBridge) {
      if (state.wakeLockWanted) {
        wakeBtn.classList.add('active');
        wakeBtn.classList.remove('warn');
        wakeLabel.textContent = '常亮中';
        wakeBtn.title = '原生系统级屏幕常亮已开启';
      } else {
        wakeBtn.classList.remove('active', 'warn');
        wakeLabel.textContent = '防熄屏关';
        wakeBtn.title = '点击开启屏幕常亮';
      }
      return;
    }

    if (!state.wakeLockWanted) {
      wakeBtn.classList.remove('active', 'warn');
      wakeLabel.textContent = '防熄屏关';
      wakeBtn.title = '点击开启屏幕常亮';
      return;
    }

    if (wakeLockSentinel) {
      wakeBtn.classList.add('active');
      wakeBtn.classList.remove('warn');
      wakeLabel.textContent = '常亮中';
      wakeBtn.title = '已锁定屏幕常亮';
    } else if (wakeLockUnsupported) {
      wakeBtn.classList.remove('active');
      wakeBtn.classList.add('warn');
      wakeLabel.textContent = '防熄屏';
      wakeBtn.title = '当前环境不支持 Wake Lock，需 HTTPS 或在系统设置延长息屏';
    } else {
      wakeBtn.classList.add('active');
      wakeBtn.classList.remove('warn');
      wakeLabel.textContent = '防熄屏';
      wakeBtn.title = '点击屏幕任意处激活常亮';
    }
  }

  function trySilentVideoFallback() {
    try {
      if (fallbackVideo) return;
      const tinyCanvas = document.createElement('canvas');
      tinyCanvas.width = 2;
      tinyCanvas.height = 2;
      const ctx = tinyCanvas.getContext('2d');
      if (!ctx || typeof tinyCanvas.captureStream !== 'function') return;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 2, 2);

      const video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;bottom:0;right:0;';
      video.srcObject = tinyCanvas.captureStream(1);
      document.body.appendChild(video);
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
      fallbackVideo = video;
    } catch {
      // Never throw if captureStream / play is unsupported
    }
  }

  function stopSilentVideoFallback() {
    try {
      if (!fallbackVideo) return;
      fallbackVideo.pause();
      fallbackVideo.srcObject = null;
      fallbackVideo.remove();
      fallbackVideo = null;
    } catch {
      // Ignore cleanup issues
    }
  }

  async function requestWakeLock() {
    if (!state.wakeLockWanted) return;

    if (nativeBridge) {
      try {
        nativeBridge.setKeepScreenOn(true);
      } catch {
        // Ignore
      }
      renderWakeBtn();
      return;
    }

    if (!('wakeLock' in navigator) || typeof navigator.wakeLock?.request !== 'function') {
      wakeLockUnsupported = true;
      trySilentVideoFallback();
      renderWakeBtn();
      return;
    }

    try {
      if (wakeLockSentinel) return;
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel = sentinel;
      wakeLockUnsupported = false;
      sentinel.addEventListener('release', () => {
        if (wakeLockSentinel === sentinel) {
          wakeLockSentinel = null;
          renderWakeBtn();
        }
      });
      renderWakeBtn();
    } catch {
      if (window.location.protocol === 'file:') {
        wakeLockUnsupported = true;
      }
      trySilentVideoFallback();
      renderWakeBtn();
    }
  }

  async function releaseWakeLock() {
    if (nativeBridge) {
      try {
        nativeBridge.setKeepScreenOn(false);
      } catch {
        // Ignore
      }
      renderWakeBtn();
      return;
    }

    stopSilentVideoFallback();
    if (!wakeLockSentinel) {
      renderWakeBtn();
      return;
    }
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore
    }
    wakeLockSentinel = null;
    renderWakeBtn();
  }

  // --- Fullscreen / Native Physical Max Brightness Toggle ---

  function syncFullscreenOrBrightnessBtn() {
    if (nativeBridge) {
      const active = Boolean(nativeBridge.getMaxBrightness());
      fullscreenBtn.classList.toggle('active', active);
      fullscreenBtn.textContent = active ? '满亮中' : '系统亮度';
      fullscreenBtn.title = active
        ? '已自动拉满屏幕物理背光（切出应用自动恢复）'
        : '点击拉满屏幕物理背光';
      return;
    }

    const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    fullscreenBtn.classList.toggle('active', active);
    fullscreenBtn.textContent = active ? '退出全屏' : '全屏';
  }

  async function handleActionBtnClick() {
    if (nativeBridge) {
      try {
        const next = !Boolean(nativeBridge.getMaxBrightness());
        nativeBridge.setMaxBrightness(next);
      } catch {
        // Ignore
      }
      syncFullscreenOrBrightnessBtn();
      return;
    }

    try {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if (!isFs) {
        const el = document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      }
    } catch {
      // Some webviews disallow manual fullscreen toggles
    }
  }

  // --- Event Listeners ---

  modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.mode = tab.dataset.mode;
      saveState();
      render();
    });
  });

  // White listeners
  whitePresetsEl.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip) return;
    const preset = WHITE_PRESETS.find((p) => p.id === chip.dataset.preset);
    if (!preset) return;
    state.white = {
      kelvin: preset.kelvin,
      tint: preset.tint,
      brightness: preset.brightness,
      presetId: preset.id
    };
    saveState();
    render();
  });

  whiteBrightnessInput.addEventListener('input', () => {
    state.white.brightness = Number(whiteBrightnessInput.value);
    state.white.presetId = null;
    saveState();
    render();
  });

  whiteKelvinInput.addEventListener('input', () => {
    state.white.kelvin = Number(whiteKelvinInput.value);
    state.white.presetId = null;
    saveState();
    render();
  });

  whiteTintInput.addEventListener('input', () => {
    state.white.tint = Number(whiteTintInput.value);
    state.white.presetId = null;
    saveState();
    render();
  });

  // Color listeners
  colorPresetsEl.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip) return;
    const preset = COLOR_PRESETS.find((p) => p.id === chip.dataset.preset);
    if (!preset) return;
    state.color = {
      h: preset.h,
      s: preset.s,
      brightness: preset.brightness,
      presetId: preset.id
    };
    saveState();
    render();
  });

  colorHueInput.addEventListener('input', () => {
    state.color.h = Number(colorHueInput.value);
    state.color.presetId = null;
    saveState();
    render();
  });

  colorSatInput.addEventListener('input', () => {
    state.color.s = Number(colorSatInput.value);
    state.color.presetId = null;
    saveState();
    render();
  });

  colorBrightnessInput.addEventListener('input', () => {
    state.color.brightness = Number(colorBrightnessInput.value);
    state.color.presetId = null;
    saveState();
    render();
  });

  // Dual listeners
  dualPresetsEl.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip) return;
    const preset = DUAL_PRESETS.find((p) => p.id === chip.dataset.preset);
    if (!preset) return;
    state.dual = {
      a: { ...preset.a },
      b: { ...preset.b },
      angle: preset.angle,
      softness: preset.softness,
      brightness: preset.brightness,
      activeZone: state.dual.activeZone,
      presetId: preset.id
    };
    saveState();
    render();
  });

  zoneABtn.addEventListener('click', () => {
    state.dual.activeZone = 'a';
    saveState();
    render();
  });

  zoneBBtn.addEventListener('click', () => {
    state.dual.activeZone = 'b';
    saveState();
    render();
  });

  swapZonesBtn.addEventListener('click', () => {
    const prevA = { ...state.dual.a };
    state.dual.a = { ...state.dual.b };
    state.dual.b = prevA;
    state.dual.presetId = null;
    saveState();
    render();
  });

  dirButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dual.angle = Number(btn.dataset.angle);
      state.dual.presetId = null;
      saveState();
      render();
    });
  });

  dualHueInput.addEventListener('input', () => {
    state.dual[state.dual.activeZone].h = Number(dualHueInput.value);
    state.dual.presetId = null;
    saveState();
    render();
  });

  dualSatInput.addEventListener('input', () => {
    state.dual[state.dual.activeZone].s = Number(dualSatInput.value);
    state.dual.presetId = null;
    saveState();
    render();
  });

  dualSoftnessInput.addEventListener('input', () => {
    state.dual.softness = Number(dualSoftnessInput.value);
    state.dual.presetId = null;
    saveState();
    render();
  });

  dualBrightnessInput.addEventListener('input', () => {
    state.dual.brightness = Number(dualBrightnessInput.value);
    state.dual.presetId = null;
    saveState();
    render();
  });

  // Header & Canvas controls
  collapseBtn.addEventListener('click', () => {
    setCollapsed(true);
  });

  canvas.addEventListener('click', () => {
    setCollapsed(!isCollapsed);
  });

  wakeBtn.addEventListener('click', () => {
    state.wakeLockWanted = !state.wakeLockWanted;
    saveState();
    if (state.wakeLockWanted) {
      requestWakeLock();
    } else {
      releaseWakeLock();
    }
  });

  fullscreenBtn.addEventListener('click', handleActionBtnClick);

  if (!nativeBridge) {
    document.addEventListener('fullscreenchange', syncFullscreenOrBrightnessBtn);
    document.addEventListener('webkitfullscreenchange', syncFullscreenOrBrightnessBtn);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.wakeLockWanted) {
        requestWakeLock();
      }
    });

    const firstGestureWake = () => {
      if (state.wakeLockWanted && !wakeLockSentinel) {
        requestWakeLock();
      }
    };
    document.addEventListener('pointerdown', firstGestureWake, { once: true, passive: true });
  }

  // Brightness tip dismissal (auto-hidden in native app since backlight is auto-maxed)
  if (nativeBridge) {
    brightnessTip.classList.add('hidden');
  } else {
    try {
      if (localStorage.getItem(TIP_DISMISSED_KEY) === '1') {
        brightnessTip.classList.add('hidden');
      }
    } catch {
      // Ignore
    }
  }

  tipCloseBtn.addEventListener('click', () => {
    brightnessTip.classList.add('hidden');
    try {
      localStorage.setItem(TIP_DISMISSED_KEY, '1');
    } catch {
      // Ignore
    }
  });

  // Boot
  buildPresets();
  render();
  syncFullscreenOrBrightnessBtn();
  if (state.wakeLockWanted) {
    requestWakeLock();
  }
})();
