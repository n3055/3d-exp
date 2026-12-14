import * as THREE from 'three/webgpu';
import { NIMSDAI_EXPEDITION } from './nimsdai.js';
import { OVERVIEW_CAMERA } from './peaks.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function buildTrailSpan(text, delayMs, accent = false) {
  const stack = document.createElement('span');
  stack.className = `trail-stack${accent ? ' is-accent' : ''}`;
  stack.style.setProperty('--d', `${delayMs}ms`);

  for (const cls of ['g4', 'g3', 'g2', 'g1']) {
    const g = document.createElement('span');
    g.className = `trail-layer trail-ghost ${cls}`;
    g.setAttribute('aria-hidden', 'true');
    g.textContent = text;
    stack.appendChild(g);
  }

  const lead = document.createElement('span');
  lead.className = 'trail-layer trail-lead';
  lead.textContent = text;
  stack.appendChild(lead);

  return stack;
}

function computeCameraForView(targetVec, { yaw, pitch, distance }) {
  const cosP = Math.cos(pitch);
  return new THREE.Vector3(
    targetVec.x + Math.sin(yaw) * cosP * distance,
    targetVec.y + Math.sin(pitch) * distance,
    targetVec.z + Math.cos(yaw) * cosP * distance
  );
}

export function createCinemaDirector({
  layer,
  camera,
  controls,
  peaks,
  getCurrentMinute,
  onSolarMinute,
  onActivePeakChange,
  onTourStateChange
}) {
  layer.innerHTML = `
    <div class="cinema-vignette"></div>
    <section class="cinema-intro" id="cinema-intro" hidden>
      <div class="intro-kicker">NIRMAL "NIMSDAI" PURJA · 2019</div>
      <div class="trail-title" id="intro-title"></div>
      <div class="trail-quote" id="intro-quote"></div>
      <div class="intro-sub">14 EIGHT-THOUSANDERS · 6 MONTHS 6 DAYS · EXACT SUMMIT SOLAR SHADOWS</div>
      <button type="button" class="intro-skip-btn" id="btn-skip-intro">Skip Intro → Begin Ascent</button>
    </section>
    <aside class="cinema-chapter" id="cinema-chapter" hidden></aside>
    <section class="cinema-outro" id="cinema-outro" hidden>
      <div class="outro-kicker">14 / 14 CONQUERED · 23 APR → 29 OCT 2019 · 6 MONTHS 6 DAYS</div>
      <div class="outro-quote" id="outro-quote"></div>
      <div class="outro-author">~ Nimsdai</div>
    </section>
  `;

  const elIntro = layer.querySelector('#cinema-intro');
  const elIntroTitle = layer.querySelector('#intro-title');
  const elIntroQuote = layer.querySelector('#intro-quote');
  const btnSkipIntro = layer.querySelector('#btn-skip-intro');
  const elChapter = layer.querySelector('#cinema-chapter');
  const elOutro = layer.querySelector('#cinema-outro');
  const elOutroQuote = layer.querySelector('#outro-quote');

  let state = 'idle'; // 'idle' | 'intro' | 'tour' | 'finale' | 'paused'
  let phaseTimer = 0;
  let stepIndex = 0;
  let subPhase = 'fly'; // 'fly' | 'orbit'
  let subTimer = 0;
  let flyDuration = 1.6;
  let orbitDuration = 2.4;

  let flyStartPos = new THREE.Vector3();
  let flyStartTarget = new THREE.Vector3();
  let flyDestPos = new THREE.Vector3();
  let flyDestTarget = new THREE.Vector3();
  let flyArcLift = 12;
  let flyStartMinute = 960;
  let flyDestMinute = 840;

  let activeStep = null;
  let activePeak = null;

  function renderIntroTypography() {
    elIntroTitle.innerHTML = '';
    elIntroQuote.innerHTML = '';

    elIntroTitle.appendChild(buildTrailSpan('14 PEAKS!', 60, true));

    const words = ['PROJECT', 'POSSIBLE'];
    words.forEach((word, i) => {
      elIntroQuote.appendChild(buildTrailSpan(word, 340 + i * 110, word === 'POSSIBLE'));
    });
  }

  function renderChapterCard(step, peak) {
    elChapter.hidden = false;
    elChapter.classList.remove('is-leaving');
    elChapter.innerHTML = `
      <div class="chapter-eyebrow">
        <span class="chapter-pill">${String(step.order).padStart(2, '0')} / 14</span>
        <span>${step.phase}</span>
      </div>
      <div class="chapter-peak-title" id="chapter-peak-title"></div>
      <div class="chapter-meta">
        <span>${peak.elevation.toLocaleString()} M</span>
        <span>·</span>
        <span>${step.dateLabel}</span>
        <span>·</span>
        <span>SUMMIT ${step.timeLabel} LOCAL</span>
      </div>
      <div class="chapter-note">${step.note}</div>
    `;

    const titleWrap = elChapter.querySelector('#chapter-peak-title');
    const words = peak.name.toUpperCase().split(' ');
    words.forEach((w, idx) => {
      titleWrap.appendChild(buildTrailSpan(w, idx * 75, idx === 0 && words.length > 1));
      if (idx < words.length - 1) titleWrap.appendChild(document.createTextNode(' '));
    });
  }

  function renderFinaleOutro() {
    elChapter.hidden = true;
    elOutro.hidden = false;
    elOutro.classList.remove('is-fading-out');
    elOutroQuote.innerHTML = '';

    const words = ['GIVING', 'UP', 'IS', 'NOT', 'IN', 'THE', 'BLOOD', 'SIR!'];
    words.forEach((word, i) => {
      const isHighlight = word === 'NOT' || word === 'BLOOD' || word === 'SIR!';
      elOutroQuote.appendChild(buildTrailSpan(word, 280 + i * 175, isHighlight));
    });
  }

  function beginStep(idx) {
    stepIndex = idx;
    activeStep = NIMSDAI_EXPEDITION[idx];
    activePeak = peaks.find((p) => p.id === activeStep.peakId);

    subPhase = 'fly';
    subTimer = 0;

    flyStartPos.copy(camera.position);
    flyStartTarget.copy(controls.target);

    flyDestTarget.set(activePeak.worldX, activePeak.worldY * 0.56, activePeak.worldZ);
    flyDestPos.copy(computeCameraForView(flyDestTarget, activeStep.cinemaView));

    const travelDist = flyStartTarget.distanceTo(flyDestTarget);
    flyDuration = Math.min(2.3, Math.max(1.15, 0.85 + travelDist * 0.0085));
    orbitDuration = 2.4;
    flyArcLift = Math.min(26, travelDist * 0.14);

    flyStartMinute = getCurrentMinute();
    flyDestMinute = activeStep.minute;

    renderChapterCard(activeStep, activePeak);
    onActivePeakChange?.(activePeak, false);
  }

  function beginFinale() {
    state = 'finale';
    layer.classList.add('is-finale');
    onTourStateChange?.('finale');
    subTimer = 0;
    flyDuration = 2.6;
    orbitDuration = 6.6; // Slow animation (~3s) + pause (~2.3s) + smooth fade (~1.3s)

    flyStartPos.copy(camera.position);
    flyStartTarget.copy(controls.target);
    flyDestTarget.set(...OVERVIEW_CAMERA.target);
    flyDestPos.copy(computeCameraForView(flyDestTarget, OVERVIEW_CAMERA));
    flyArcLift = 18;
    flyStartMinute = getCurrentMinute();
    flyDestMinute = 16 * 60 + 25; // Golden late-afternoon panorama

    renderFinaleOutro();
    onActivePeakChange?.(null, true);
  }

  function start({ skipIntro = false, startStep = 0, finaleOnly = false } = {}) {
    layer.classList.add('is-active');
    elOutro.hidden = true;
    elOutro.classList.remove('is-fading-out');

    if (finaleOnly) {
      layer.classList.remove('is-intro');
      elIntro.hidden = true;
      onTourStateChange?.('playing');
      const ovTarget = new THREE.Vector3(...OVERVIEW_CAMERA.target);
      controls.target.copy(ovTarget);
      camera.position.copy(computeCameraForView(ovTarget, OVERVIEW_CAMERA));
      controls.update();
      onSolarMinute(16 * 60 + 25);
      beginFinale();
      return;
    }

    if (skipIntro) {
      layer.classList.remove('is-intro');
      elIntro.hidden = true;
      state = 'tour';
      onTourStateChange?.('playing');
      const idx = Math.max(0, Math.min(NIMSDAI_EXPEDITION.length - 1, startStep));
      const step = NIMSDAI_EXPEDITION[idx];
      const peak = peaks.find((p) => p.id === step.peakId);
      if (peak) {
        const tVec = new THREE.Vector3(peak.worldX, peak.worldY * 0.56, peak.worldZ);
        controls.target.copy(tVec);
        camera.position.copy(
          computeCameraForView(tVec, {
            yaw: step.cinemaView.yaw - 0.35,
            pitch: step.cinemaView.pitch + 0.06,
            distance: step.cinemaView.distance * 1.38
          })
        );
        controls.update();
        onSolarMinute(step.minute - 45);
      }
      beginStep(idx);
      return;
    }

    state = 'intro';
    layer.classList.add('is-intro');
    onTourStateChange?.('intro');
    phaseTimer = 0;
    elChapter.hidden = true;
    elIntro.hidden = false;
    elIntro.classList.remove('is-exiting');

    // Start overview aerial shot behind the intro quote
    const ovTarget = new THREE.Vector3(...OVERVIEW_CAMERA.target);
    controls.target.copy(ovTarget);
    camera.position.copy(computeCameraForView(ovTarget, {
      yaw: -0.18,
      pitch: 0.25,
      distance: 235
    }));
    controls.update();

    onSolarMinute(16 * 60 + 30);
    onActivePeakChange?.(null, true);
    renderIntroTypography();
  }

  function skipIntro() {
    if (state !== 'intro') return;
    elIntro.classList.add('is-exiting');
    setTimeout(() => {
      if (state === 'intro') {
        layer.classList.remove('is-intro');
        elIntro.hidden = true;
        state = 'tour';
        onTourStateChange?.('playing');
        beginStep(0);
      }
    }, 380);
  }

  function stop(silent = false) {
    state = 'idle';
    layer.classList.remove('is-active', 'is-intro', 'is-finale');
    elIntro.hidden = true;
    elChapter.hidden = true;
    elOutro.hidden = true;
    elOutro.classList.remove('is-fading-out');
    if (!silent) onTourStateChange?.('idle');
  }

  function pause() {
    if (state === 'tour' || state === 'finale' || state === 'intro') {
      if (state === 'intro' || state === 'finale') {
        stop();
        return;
      }
      state = 'paused';
      layer.classList.remove('is-active');
      elChapter.classList.add('is-leaving');
      onTourStateChange?.('paused');
    }
  }

  function resume() {
    if (state === 'paused') {
      state = 'tour';
      layer.classList.add('is-active');
      elChapter.hidden = false;
      elChapter.classList.remove('is-leaving');
      onTourStateChange?.('playing');
    } else if (state === 'idle') {
      start({ skipIntro: true });
    }
  }

  btnSkipIntro.addEventListener('click', (e) => {
    e.stopPropagation();
    skipIntro();
  });

  function update(dt) {
    if (state === 'idle' || state === 'paused') return false;

    if (state === 'intro') {
      phaseTimer += dt;
      // Gentle aerial drift across the Himalayan skyline during quote entry
      const ovTarget = new THREE.Vector3(...OVERVIEW_CAMERA.target);
      const yaw = -0.18 + phaseTimer * 0.065;
      const dist = 235 - phaseTimer * 8.0;
      controls.target.copy(ovTarget);
      camera.position.copy(computeCameraForView(ovTarget, { yaw, pitch: 0.25, distance: dist }));
      controls.update();

      if (phaseTimer >= 4.0 && !elIntro.classList.contains('is-exiting')) {
        elIntro.classList.add('is-exiting');
      }
      if (phaseTimer >= 4.65) {
        layer.classList.remove('is-intro');
        elIntro.hidden = true;
        state = 'tour';
        onTourStateChange?.('playing');
        beginStep(0);
      }
      return true;
    }

    if (state === 'tour') {
      subTimer += dt;

      if (subPhase === 'fly') {
        const rawT = Math.min(1, subTimer / flyDuration);
        const t = easeInOutCubic(rawT);

        controls.target.lerpVectors(flyStartTarget, flyDestTarget, t);
        camera.position.lerpVectors(flyStartPos, flyDestPos, t);
        camera.position.y += Math.sin(Math.PI * rawT) * flyArcLift;

        // Smooth solar shadow sweep to the exact summit clock time
        let diff = flyDestMinute - flyStartMinute;
        if (diff > 720) diff -= 1440;
        if (diff < -720) diff += 1440;
        const interpMin = flyStartMinute + diff * t;
        onSolarMinute(interpMin);

        controls.update();

        if (rawT >= 1) {
          subPhase = 'orbit';
          subTimer = 0;
          onSolarMinute(flyDestMinute);
        }
      } else {
        // Hero orbital sweep around the peak at its exact summit lighting/shadows
        const t = Math.min(1, subTimer / orbitDuration);
        const sweepYaw = activeStep.cinemaView.yaw + (t - 0.0) * 0.28;
        const sweepPitch = activeStep.cinemaView.pitch + Math.sin(t * Math.PI) * 0.03;
        const sweepDist = activeStep.cinemaView.distance * (1.0 - t * 0.08);

        controls.target.copy(flyDestTarget);
        camera.position.copy(
          computeCameraForView(flyDestTarget, {
            yaw: sweepYaw,
            pitch: sweepPitch,
            distance: sweepDist
          })
        );
        controls.update();

        if (t >= 0.85 && !elChapter.classList.contains('is-leaving')) {
          elChapter.classList.add('is-leaving');
        }

        if (t >= 1) {
          if (stepIndex + 1 < NIMSDAI_EXPEDITION.length) {
            beginStep(stepIndex + 1);
          } else {
            beginFinale();
          }
        }
      }
      return true;
    }

    if (state === 'finale') {
      subTimer += dt;
      const total = flyDuration + orbitDuration;
      const rawT = Math.min(1, subTimer / flyDuration);
      const t = easeInOutCubic(rawT);

      if (subTimer <= flyDuration) {
        controls.target.lerpVectors(flyStartTarget, flyDestTarget, t);
        camera.position.lerpVectors(flyStartPos, flyDestPos, t);
        camera.position.y += Math.sin(Math.PI * rawT) * flyArcLift;
        let diff = flyDestMinute - flyStartMinute;
        if (diff > 720) diff -= 1440;
        if (diff < -720) diff += 1440;
        onSolarMinute(flyStartMinute + diff * t);
        controls.update();
      } else {
        const holdT = (subTimer - flyDuration) / orbitDuration;
        controls.target.copy(flyDestTarget);
        camera.position.copy(
          computeCameraForView(flyDestTarget, {
            yaw: OVERVIEW_CAMERA.yaw + holdT * 0.08,
            pitch: OVERVIEW_CAMERA.pitch,
            distance: OVERVIEW_CAMERA.distance
          })
        );
        controls.update();
        if (subTimer >= total - 1.45 && !elOutro.classList.contains('is-fading-out')) {
          elOutro.classList.add('is-fading-out');
        }
      }

      if (subTimer >= total) {
        stop();
      }
      return true;
    }

    return false;
  }

  function getState() {
    return state;
  }

  return {
    start,
    stop,
    pause,
    resume,
    skipIntro,
    update,
    getState
  };
}
