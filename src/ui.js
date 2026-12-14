import { EFFECT_PRESETS } from './mountainMaterial.js';

const ICONS = {
  sun: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  moon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  clock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  chevronLeft: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  chevronRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
  chevronDown: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
  mountain: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>`,
  pin: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  eyeOff: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`,
  play: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
  pause: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  replay: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`
};

export function formatTimeHHMM(minute) {
  const m = ((Math.floor(minute) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function createHud({
  root,
  peaks,
  initialPeak,
  initialMinute,
  initialTreatment,
  onSelectPeak,
  onPrevPeak,
  onNextPeak,
  onOverview,
  onTimeChange,
  onToggleLocalTime,
  onTreatmentChange,
  onTogglePins,
  onToggleHud,
  onToggleTour,
  onReplayTour
}) {
  root.innerHTML = `
    <details class="telemetry-card glass-panel" id="telemetry-card">
      <summary>
        <span class="backend-dot"></span>
        <span id="hud-backend">WebGPU</span>
        <span class="telemetry-sep">·</span>
        <span class="telemetry-fps" id="hud-fps">-- FPS</span>
        <span class="telemetry-sep">·</span>
        <span id="hud-summary-peak">${initialPeak.name}</span>
      </summary>
      <div class="telemetry-body">
        <div class="telemetry-grid">
          <div class="metric-item">
            <span class="metric-label">Frame Time</span>
            <span class="metric-value" id="hud-frametime">-- ms</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">Resolution</span>
            <span class="metric-value" id="hud-resolution">--</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">Elevation</span>
            <span class="metric-value" id="hud-elev">${initialPeak.elevation.toLocaleString()} m</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">Range / Dist</span>
            <span class="metric-value" id="hud-dist">--</span>
          </div>
        </div>
        <div class="peak-blurb" id="hud-blurb">${initialPeak.blurb}</div>
        <div class="controls-hint">
          <kbd>Drag</kbd> orbit · <kbd>Right-drag</kbd> pan · <kbd>Scroll</kbd> zoom ·
          <kbd>WASD</kbd> fly · <kbd>←/→</kbd> peaks · <kbd>Space</kbd> pause/resume · <kbd>P</kbd> replay film · <kbd>H</kbd> hide HUD
        </div>
      </div>
    </details>

    <div class="top-right-actions">
      <button type="button" class="icon-pill-btn" id="btn-tour-toggle" aria-pressed="false" title="Play or pause Project Possible 14-peak sequence (Space)">
        ${ICONS.play}
        <span id="btn-tour-label">14 Peaks Film</span>
      </button>
      <button type="button" class="icon-pill-btn" id="btn-tour-replay" title="Replay intro & full 14-peak expedition (P)">
        ${ICONS.replay}
      </button>
      <button type="button" class="icon-pill-btn" id="btn-effects" aria-expanded="false" aria-controls="effects-popover">
        <span class="look-swatch" id="btn-effects-swatch" data-look="${initialTreatment.preset.id}"></span>
        <span>Effects</span>
        ${ICONS.chevronDown}
      </button>
    </div>

    <section class="effects-popover glass-panel" id="effects-popover" aria-label="Render Effects" hidden>
      <div class="effect-choices" id="effect-choices">
        ${EFFECT_PRESETS.map(
          (p) => `
          <button type="button" class="effect-choice-btn" data-preset="${p.id}" aria-pressed="${p.id === initialTreatment.preset.id}">
            <span class="look-swatch" data-look="${p.id}"></span>
            <span>${p.label}</span>
          </button>`
        ).join('')}
      </div>
      <div class="strength-rows">
        <label class="strength-row">
          <span id="strength-label">${initialTreatment.preset.id === 'mix' ? 'Glow' : 'Strength'}</span>
          <input type="range" id="strength-slider" min="0" max="100" step="1" value="${initialTreatment.strength}" />
          <span id="strength-value">${initialTreatment.strength}%</span>
        </label>
        <label class="strength-row" id="dither-row" ${initialTreatment.preset.id === 'mix' ? '' : 'hidden'}>
          <span>Dither</span>
          <input type="range" id="dither-slider" min="0" max="100" step="1" value="${initialTreatment.ditherOverlay}" />
          <span id="dither-value">${initialTreatment.ditherOverlay}%</span>
        </label>
      </div>
      <div class="popover-toggles">
        <button type="button" class="popover-toggle-btn" id="btn-toggle-pins" aria-pressed="true">
          ${ICONS.pin} Summit Pins
        </button>
        <button type="button" class="popover-toggle-btn" id="btn-hide-hud" aria-pressed="false">
          ${ICONS.eyeOff} Hide HUD
        </button>
      </div>
    </section>

    <div class="bottom-dock">
      <section class="peaks-drawer glass-panel" id="peaks-drawer" aria-label="All 14 Eight-Thousanders" hidden>
        <div class="peaks-drawer-header">
          <span class="peaks-drawer-title">14 Eight-Thousanders (&gt;8,000 m)</span>
          <button type="button" class="nav-btn" id="btn-drawer-overview">${ICONS.mountain} Fly to Overview</button>
        </div>
        <div class="peaks-grid" id="peaks-grid">
          ${peaks
            .map(
              (p) => `
            <button type="button" class="peak-card-btn${p.id === initialPeak.id ? ' is-active' : ''}" data-peak-id="${p.id}">
              <span class="peak-card-rank">#${p.rank}</span>
              <span class="peak-card-info">
                <span class="peak-card-name">${p.name}</span>
                <span class="peak-card-range">${p.range} · ${p.country}</span>
              </span>
              <span class="peak-card-elev">${p.elevation.toLocaleString()}m</span>
            </button>`
            )
            .join('')}
        </div>
      </section>

      <div class="peak-nav-bar glass-panel">
        <button type="button" class="nav-btn" id="btn-prev-peak" title="Previous peak (Left Arrow)">
          ${ICONS.chevronLeft} Prev
        </button>
        <button type="button" class="peak-picker-trigger" id="btn-peak-picker" aria-expanded="false">
          <span class="peak-trigger-left">
            <span class="peak-badge" id="picker-rank">#${initialPeak.rank}</span>
            <span class="peak-trigger-name" id="picker-name">${initialPeak.name}</span>
          </span>
          <span class="peak-trigger-elev" id="picker-elev">${initialPeak.elevation.toLocaleString()}m ▾</span>
        </button>
        <button type="button" class="nav-btn" id="btn-overview" aria-pressed="false" title="Panorama of all 14 peaks (O)">
          ${ICONS.mountain} All 14
        </button>
        <button type="button" class="nav-btn" id="btn-next-peak" title="Next peak (Right Arrow)">
          Next ${ICONS.chevronRight}
        </button>
      </div>

      <div class="solar-controls glass-panel">
        <div class="solar-modes">
          <button type="button" id="btn-day" aria-label="Noon daylight (12:00)" title="Daylight (12:00)">
            <span class="sun-icon">${ICONS.sun}</span>
          </button>
          <span class="solar-time" id="solar-time-text">${formatTimeHHMM(initialMinute)}</span>
          <button type="button" id="btn-night" aria-label="Midnight moonlight (00:00)" title="Midnight (00:00)">
            <span class="moon-icon">${ICONS.moon}</span>
          </button>
        </div>
        <input
          type="range"
          id="solar-slider"
          class="solar-slider"
          min="0"
          max="1439"
          step="1"
          value="${Math.floor(initialMinute)}"
          aria-label="Time of day"
        />
        <button type="button" class="nav-btn" id="btn-local-time" aria-pressed="false" title="Follow local device clock">
          ${ICONS.clock} Local
        </button>
      </div>
    </div>

    <button type="button" class="icon-pill-btn hud-restore-btn" id="btn-restore-hud" title="Show HUD (H)">
      Show HUD
    </button>
  `;

  const el = {
    backend: root.querySelector('#hud-backend'),
    fps: root.querySelector('#hud-fps'),
    summaryPeak: root.querySelector('#hud-summary-peak'),
    frametime: root.querySelector('#hud-frametime'),
    resolution: root.querySelector('#hud-resolution'),
    elev: root.querySelector('#hud-elev'),
    dist: root.querySelector('#hud-dist'),
    blurb: root.querySelector('#hud-blurb'),
    btnEffects: root.querySelector('#btn-effects'),
    btnEffectsSwatch: root.querySelector('#btn-effects-swatch'),
    btnTourToggle: root.querySelector('#btn-tour-toggle'),
    btnTourReplay: root.querySelector('#btn-tour-replay'),
    effectsPopover: root.querySelector('#effects-popover'),
    effectChoices: root.querySelector('#effect-choices'),
    strengthLabel: root.querySelector('#strength-label'),
    strengthSlider: root.querySelector('#strength-slider'),
    strengthValue: root.querySelector('#strength-value'),
    ditherRow: root.querySelector('#dither-row'),
    ditherSlider: root.querySelector('#dither-slider'),
    ditherValue: root.querySelector('#dither-value'),
    btnTogglePins: root.querySelector('#btn-toggle-pins'),
    btnHideHud: root.querySelector('#btn-hide-hud'),
    btnRestoreHud: root.querySelector('#btn-restore-hud'),
    peaksDrawer: root.querySelector('#peaks-drawer'),
    peaksGrid: root.querySelector('#peaks-grid'),
    btnDrawerOverview: root.querySelector('#btn-drawer-overview'),
    btnPrevPeak: root.querySelector('#btn-prev-peak'),
    btnNextPeak: root.querySelector('#btn-next-peak'),
    btnPeakPicker: root.querySelector('#btn-peak-picker'),
    btnOverview: root.querySelector('#btn-overview'),
    pickerRank: root.querySelector('#picker-rank'),
    pickerName: root.querySelector('#picker-name'),
    pickerElev: root.querySelector('#picker-elev'),
    btnDay: root.querySelector('#btn-day'),
    btnNight: root.querySelector('#btn-night'),
    solarTimeText: root.querySelector('#solar-time-text'),
    solarSlider: root.querySelector('#solar-slider'),
    btnLocalTime: root.querySelector('#btn-local-time')
  };

  let treatment = { ...initialTreatment };
  let pinsVisible = true;

  function syncTreatmentUI() {
    el.btnEffectsSwatch.dataset.look = treatment.preset.id;
    for (const btn of el.effectChoices.querySelectorAll('[data-preset]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.preset === treatment.preset.id));
    }
    const isNatural = treatment.preset.mode === 0;
    const isMix = treatment.preset.id === 'mix';
    el.strengthLabel.textContent = isMix ? 'Glow' : 'Strength';
    el.strengthSlider.disabled = isNatural;
    el.strengthSlider.value = String(treatment.strength);
    el.strengthValue.textContent = `${treatment.strength}%`;
    el.ditherRow.hidden = !isMix;
    el.ditherSlider.value = String(treatment.ditherOverlay);
    el.ditherValue.textContent = `${treatment.ditherOverlay}%`;
  }

  el.btnEffects.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.effectsPopover.hidden;
    el.effectsPopover.hidden = !open;
    el.btnEffects.setAttribute('aria-expanded', String(open));
    if (open) {
      el.peaksDrawer.hidden = true;
      el.btnPeakPicker.setAttribute('aria-expanded', 'false');
    }
  });

  el.effectChoices.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    const preset = EFFECT_PRESETS.find((p) => p.id === btn.dataset.preset);
    if (!preset) return;
    treatment = {
      preset,
      strength: preset.strength,
      ditherOverlay: preset.dither ?? 0
    };
    syncTreatmentUI();
    onTreatmentChange(treatment);
  });

  el.strengthSlider.addEventListener('input', () => {
    treatment = { ...treatment, strength: el.strengthSlider.valueAsNumber };
    el.strengthValue.textContent = `${treatment.strength}%`;
    onTreatmentChange(treatment);
  });

  el.ditherSlider.addEventListener('input', () => {
    treatment = { ...treatment, ditherOverlay: el.ditherSlider.valueAsNumber };
    el.ditherValue.textContent = `${treatment.ditherOverlay}%`;
    onTreatmentChange(treatment);
  });

  el.btnTogglePins.addEventListener('click', () => {
    pinsVisible = !pinsVisible;
    el.btnTogglePins.setAttribute('aria-pressed', String(pinsVisible));
    onTogglePins(pinsVisible);
  });

  el.btnHideHud.addEventListener('click', () => onToggleHud(true));
  el.btnRestoreHud.addEventListener('click', () => onToggleHud(false));
  el.btnTourToggle.addEventListener('click', () => onToggleTour?.());
  el.btnTourReplay.addEventListener('click', () => onReplayTour?.());

  el.btnPeakPicker.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.peaksDrawer.hidden;
    el.peaksDrawer.hidden = !open;
    el.btnPeakPicker.setAttribute('aria-expanded', String(open));
    if (open) {
      el.effectsPopover.hidden = true;
      el.btnEffects.setAttribute('aria-expanded', 'false');
    }
  });

  el.peaksGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-peak-id]');
    if (!btn) return;
    const peak = peaks.find((p) => p.id === btn.dataset.peakId);
    if (!peak) return;
    el.peaksDrawer.hidden = true;
    el.btnPeakPicker.setAttribute('aria-expanded', 'false');
    onSelectPeak(peak);
  });

  el.btnPrevPeak.addEventListener('click', onPrevPeak);
  el.btnNextPeak.addEventListener('click', onNextPeak);
  el.btnOverview.addEventListener('click', () => {
    el.peaksDrawer.hidden = true;
    el.btnPeakPicker.setAttribute('aria-expanded', 'false');
    onOverview();
  });
  el.btnDrawerOverview.addEventListener('click', () => {
    el.peaksDrawer.hidden = true;
    el.btnPeakPicker.setAttribute('aria-expanded', 'false');
    onOverview();
  });

  el.btnDay.addEventListener('click', () => onTimeChange(720));
  el.btnNight.addEventListener('click', () => onTimeChange(0));
  el.solarSlider.addEventListener('input', () => {
    onTimeChange(el.solarSlider.valueAsNumber);
  });
  el.btnLocalTime.addEventListener('click', onToggleLocalTime);

  // Close popovers when clicking outside
  window.addEventListener('pointerdown', (e) => {
    if (!el.effectsPopover.hidden && !e.target.closest('#effects-popover') && !e.target.closest('#btn-effects')) {
      el.effectsPopover.hidden = true;
      el.btnEffects.setAttribute('aria-expanded', 'false');
    }
    if (!el.peaksDrawer.hidden && !e.target.closest('#peaks-drawer') && !e.target.closest('#btn-peak-picker')) {
      el.peaksDrawer.hidden = true;
      el.btnPeakPicker.setAttribute('aria-expanded', 'false');
    }
  });

  syncTreatmentUI();

  function setBackendLabel(label) {
    el.backend.textContent = label;
  }

  function setActivePeakUI(peak, isOverview = false) {
    el.btnOverview.setAttribute('aria-pressed', String(isOverview));
    for (const card of el.peaksGrid.querySelectorAll('[data-peak-id]')) {
      card.classList.toggle('is-active', !isOverview && card.dataset.peakId === peak?.id);
    }

    if (isOverview || !peak) {
      el.summaryPeak.textContent = 'All 14 Peaks';
      el.pickerRank.textContent = '14';
      el.pickerName.textContent = 'Himalaya–Karakoram Panorama';
      el.pickerElev.textContent = '8,027–8,849m ▾';
      el.elev.textContent = '14 × >8,000 m';
      el.blurb.textContent =
        'Continuous mathematical range uniting all 14 Eight-Thousanders from Nanga Parbat & K2 across Nepal to Kangchenjunga.';
    } else {
      el.summaryPeak.textContent = `${peak.name} ${peak.elevation.toLocaleString()}m`;
      el.pickerRank.textContent = `#${peak.rank}`;
      el.pickerName.textContent = peak.name;
      el.pickerElev.textContent = `${peak.elevation.toLocaleString()}m ▾`;
      el.elev.textContent = `${peak.elevation.toLocaleString()} m`;
      el.blurb.textContent = `${peak.range} (${peak.country}, FA ${peak.firstAscent}) — ${peak.blurb}`;
    }
  }

  function setSolarUI(minute, isLocal) {
    const m = Math.floor(minute);
    el.solarSlider.value = String(m);
    el.solarTimeText.textContent = formatTimeHHMM(m);
    el.btnLocalTime.setAttribute('aria-pressed', String(isLocal));
    el.btnDay.setAttribute('aria-pressed', String(!isLocal && m === 720));
    el.btnNight.setAttribute('aria-pressed', String(!isLocal && m === 0));
  }

  function setTelemetry({ fps, frameMs, width, height, distanceKm, rangeLabel }) {
    el.fps.textContent = `${fps} FPS`;
    el.frametime.textContent = `${frameMs.toFixed(1)} ms`;
    el.resolution.textContent = `${width} × ${height}`;
    el.dist.textContent = `${rangeLabel} · ${distanceKm.toFixed(1)} km`;
  }

  function setPinsButtonState(visible) {
    pinsVisible = visible;
    el.btnTogglePins.setAttribute('aria-pressed', String(visible));
  }

  function setHudHiddenState(hidden) {
    root.classList.toggle('hud-hidden', hidden);
    el.btnHideHud.setAttribute('aria-pressed', String(hidden));
  }

  function setTourUIState(tourState) {
    const isPlaying = tourState === 'playing' || tourState === 'intro';
    const isPaused = tourState === 'paused';
    el.btnTourToggle.setAttribute('aria-pressed', String(isPlaying));
    el.btnTourToggle.innerHTML = `${isPlaying ? ICONS.pause : ICONS.play}<span>${
      isPlaying ? 'Pause Film' : isPaused ? 'Resume Film' : '14 Peaks Film'
    }</span>`;
  }

  return {
    setBackendLabel,
    setActivePeakUI,
    setSolarUI,
    setTelemetry,
    setPinsButtonState,
    setHudHiddenState,
    setTourUIState
  };
}
