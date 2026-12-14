import './style.css';
import * as THREE from 'three/webgpu';
import { pass, uniform } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { WORLD_W, WORLD_D, buildRidgeSegments } from './peaks.js';
import {
  buildTerrainField,
  buildTerrainChunks,
  computePeakWorldPositions,
  evaluateTerrainCPU
} from './terrain.js';
import { createSkySystem, computeSolarState } from './sky.js';
import { createMountainMaterial, EFFECT_PRESETS } from './mountainMaterial.js';
import { createNavigationController } from './navigation.js';
import { createCinemaDirector } from './cinema.js';
import { createHud } from './ui.js';

function getLocalMinute() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
}

function parseInitialState(peaks) {
  const params = new URLSearchParams(window.location.search);

  const peakParam = params.get('peak');
  const basePeak = peaks.find((p) => p.id === peakParam) ?? peaks[0]; // Default: Everest
  const distOverride = params.has('dist') ? Number(params.get('dist')) : NaN;
  const initialPeak = Number.isFinite(distOverride) && distOverride > 2
    ? { ...basePeak, view: { ...basePeak.view, distance: distOverride } }
    : basePeak;
  const isInitialOverview = peakParam === 'all';

  const effectParam = params.get('effect');
  const preset = EFFECT_PRESETS.find((e) => e.id === effectParam) ?? EFFECT_PRESETS[0];
  const strength = params.has('strength')
    ? Math.max(0, Math.min(100, Number(params.get('strength')) || preset.strength))
    : preset.strength;
  const ditherOverlay = params.has('dither')
    ? Math.max(0, Math.min(100, Number(params.get('dither')) || preset.dither || 0))
    : preset.dither || 0;

  let minute = 995; // Dramatic crisp golden-afternoon Himalayan light (16:35)
  const timeParam = params.get('time');
  if (timeParam && /^([01]\d|2[0-3]):[0-5]\d$/.test(timeParam)) {
    const [hh, mm] = timeParam.split(':').map(Number);
    minute = hh * 60 + mm;
  }

  const tourParam = params.get('tour');
  const stepParam = params.has('step') ? Number(params.get('step')) : NaN;
  const finaleOnly = params.get('finale') === '1';
  const autoPlayTour = tourParam !== '0' && (!params.has('peak') || tourParam === '1' || tourParam === 'intro');

  return {
    initialPeak,
    isInitialOverview,
    autoPlayTour,
    finaleOnly,
    startStep: Number.isFinite(stepParam) && stepParam >= 1 ? stepParam - 1 : null,
    initialTreatment: { preset, strength, ditherOverlay },
    initialMinute: minute
  };
}

async function init() {
  const canvas = document.getElementById('scene-canvas');
  const pinsLayer = document.getElementById('pins-layer');
  const cinemaLayer = document.getElementById('cinema-layer');
  const hudRoot = document.getElementById('hud-root');

  // 1. Build mathematical mountain range & calibrate all 14 summits
  const segments = buildRidgeSegments();
  const peaks = computePeakWorldPositions(segments);

  const { initialPeak, isInitialOverview, autoPlayTour, finaleOnly, startStep, initialTreatment, initialMinute } =
    parseInitialState(peaks);

  // 2. Renderer (WebGPU with automatic WebGL2 fallback)
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let activeDpr = maxDpr;
  renderer.setPixelRatio(activeDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  await renderer.init();

  const isWebGPU = renderer.backend?.isWebGPUBackend === true;

  // 3. Scene & Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    46,
    window.innerWidth / window.innerHeight,
    0.4,
    1200
  );

  // 4. Procedural Mathematical Sky & Solar Cycle (render after terrain for early-Z occlusion)
  const sky = createSkySystem();
  sky.skyMesh.renderOrder = 10;
  scene.add(sky.skyMesh);

  // 5. GPU Compute Shader Terrain Heightfield (or WebGL2 DataTexture fallback)
  const terrainField = buildTerrainField(renderer, segments);

  // 6. Frustum-Culled Mathematical Range Chunks + TSL Material
  const mountainMat = createMountainMaterial(
    terrainField.texture,
    sky.uniforms,
    terrainField.texW,
    terrainField.texH
  );
  mountainMat.setTreatment(initialTreatment);
  mountainMat.setDpr(activeDpr);

  const terrainGroup = buildTerrainChunks(segments, peaks, mountainMat.material);
  scene.add(terrainGroup);

  // 7. Post-processing RenderPipeline (2x MSAA, only used when Glow/Mix bloom is active)
  const renderPipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera, { samples: 2 });
  const scenePassColor = scenePass.getTextureNode('output');

  const bloomPass = bloom(scenePassColor);
  bloomPass.threshold.value = 0.85;
  bloomPass.strength.value = 0.72;
  bloomPass.radius.value = 0.45;

  const uBloomFactor = uniform(0.0);
  let useBloomPipeline = false;
  renderPipeline.outputNode = scenePassColor.add(bloomPass.mul(uBloomFactor));

  function updateBloomForTreatment(t) {
    const isGlowMode = t.preset.id === 'glow' || t.preset.id === 'mix';
    useBloomPipeline = isGlowMode && t.strength > 0;
    uBloomFactor.value = isGlowMode ? (t.strength / 100) * 0.75 : 0.0;
  }
  updateBloomForTreatment(initialTreatment);

  // 8. State & Navigation Controller
  let activePeakIndex = peaks.findIndex((p) => p.id === initialPeak.id);
  let isOverview = isInitialOverview;
  let pinsVisible = true;
  let hudHidden = false;
  let currentMinute = initialMinute;
  let followLocalTime = false;

  const sampleHeightAt = (wx, wz) => evaluateTerrainCPU(wx, wz, segments).height;

  let hud = null;
  let cinema = null;

  const nav = createNavigationController({
    camera,
    domElement: canvas,
    peaks,
    pinsLayer,
    sampleHeightAt,
    onSelectPeak: (peak) => {
      cinema?.pause();
      activePeakIndex = peaks.findIndex((p) => p.id === peak.id);
      isOverview = false;
      hud?.setActivePeakUI(peak, false);
    },
    onOverview: () => {
      cinema?.pause();
      isOverview = true;
      hud?.setActivePeakUI(null, true);
    }
  });

  function selectPeakByIndex(idx) {
    cinema?.pause();
    const normalized = ((idx % peaks.length) + peaks.length) % peaks.length;
    activePeakIndex = normalized;
    isOverview = false;
    const peak = peaks[normalized];
    nav.flyToPeak(peak);
    hud?.setActivePeakUI(peak, false);
  }

  function applySolarMinute(minute) {
    currentMinute = ((minute % 1440) + 1440) % 1440;
    const solar = computeSolarState(currentMinute);
    sky.update(solar);
    document.documentElement.dataset.tone = solar.isLightTone ? 'light' : 'dark';
    hud?.setSolarUI(currentMinute, followLocalTime);
  }

  cinema = createCinemaDirector({
    layer: cinemaLayer,
    camera,
    controls: nav.controls,
    peaks,
    getCurrentMinute: () => currentMinute,
    onSolarMinute: (m) => {
      followLocalTime = false;
      applySolarMinute(m);
    },
    onActivePeakChange: (peak, overview) => {
      if (overview || !peak) {
        isOverview = true;
        nav.setActivePin(null);
        hud?.setActivePeakUI(null, true);
      } else {
        isOverview = false;
        activePeakIndex = peaks.findIndex((p) => p.id === peak.id);
        nav.setActivePin(peak.id);
        hud?.setActivePeakUI(peak, false);
      }
    },
    onTourStateChange: (tourState) => {
      hud?.setTourUIState(tourState);
      if (tourState === 'intro' || tourState === 'finale') {
        nav.setPinsVisible(false);
      } else {
        nav.setPinsVisible(pinsVisible);
      }
    }
  });

  // Pause cinema if user interacts directly with the 3D viewport
  canvas.addEventListener('pointerdown', () => cinema.pause());
  canvas.addEventListener('wheel', () => cinema.pause(), { passive: true });

  // 9. Build HUD
  hud = createHud({
    root: hudRoot,
    peaks,
    initialPeak: peaks[activePeakIndex],
    initialMinute: currentMinute,
    initialTreatment,
    onSelectPeak: (peak) => {
      const idx = peaks.findIndex((p) => p.id === peak.id);
      selectPeakByIndex(idx);
    },
    onPrevPeak: () => selectPeakByIndex(activePeakIndex - 1),
    onNextPeak: () => selectPeakByIndex(activePeakIndex + 1),
    onOverview: () => {
      cinema.pause();
      nav.flyToOverview();
    },
    onTimeChange: (m) => {
      cinema.pause();
      followLocalTime = false;
      applySolarMinute(m);
    },
    onToggleLocalTime: () => {
      cinema.pause();
      followLocalTime = !followLocalTime;
      if (followLocalTime) {
        applySolarMinute(getLocalMinute());
      } else {
        hud.setSolarUI(currentMinute, false);
      }
    },
    onTreatmentChange: (t) => {
      mountainMat.setTreatment(t);
      updateBloomForTreatment(t);
    },
    onTogglePins: (visible) => {
      pinsVisible = visible;
      nav.setPinsVisible(visible);
    },
    onToggleHud: (hidden) => {
      hudHidden = hidden;
      hud.setHudHiddenState(hidden);
    },
    onToggleTour: () => {
      const s = cinema.getState();
      if (s === 'intro' || s === 'tour' || s === 'finale') {
        cinema.pause();
      } else if (s === 'paused') {
        cinema.resume();
      } else {
        cinema.start({ skipIntro: false });
      }
    },
    onReplayTour: () => {
      cinema.start({ skipIntro: false });
    }
  });

  hud.setBackendLabel(isWebGPU ? 'WebGPU' : 'WebGL2');

  // Wait briefly for Bebas Neue webfont before launching kinetic typography
  if ((autoPlayTour || finaleOnly) && document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 450))]);
  }

  // Set initial framing or launch Nimsdai cinematic sequence
  if (finaleOnly) {
    applySolarMinute(currentMinute);
    cinema.start({ finaleOnly: true });
  } else if (startStep !== null) {
    applySolarMinute(currentMinute);
    cinema.start({ skipIntro: true, startStep });
  } else if (autoPlayTour) {
    applySolarMinute(currentMinute);
    cinema.start({ skipIntro: false });
  } else if (isInitialOverview) {
    nav.jumpToOverviewImmediate();
    hud.setActivePeakUI(null, true);
    applySolarMinute(currentMinute);
  } else {
    nav.jumpToPeakImmediate(initialPeak);
    hud.setActivePeakUI(initialPeak, false);
    applySolarMinute(currentMinute);
  }

  // 10. Global Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    switch (e.key) {
      case 'ArrowLeft':
      case '[':
        e.preventDefault();
        selectPeakByIndex(activePeakIndex - 1);
        break;
      case 'ArrowRight':
      case ']':
        e.preventDefault();
        selectPeakByIndex(activePeakIndex + 1);
        break;
      case ' ':
        e.preventDefault();
        if (cinema.getState() === 'intro') {
          cinema.skipIntro();
        } else if (cinema.getState() === 'tour' || cinema.getState() === 'finale') {
          cinema.pause();
        } else if (cinema.getState() === 'paused') {
          cinema.resume();
        } else {
          cinema.start({ skipIntro: true });
        }
        break;
      case 'p':
      case 'P':
        e.preventDefault();
        cinema.start({ skipIntro: false });
        break;
      case 'Escape':
        if (cinema.getState() !== 'idle') {
          e.preventDefault();
          cinema.stop();
        }
        break;
      case 'o':
      case 'O':
      case '0':
        e.preventDefault();
        nav.flyToOverview();
        break;
      case 'Home':
      case 'r':
      case 'R':
        e.preventDefault();
        if (isOverview) nav.flyToOverview();
        else selectPeakByIndex(activePeakIndex);
        break;
      case 'm':
      case 'M':
        e.preventDefault();
        pinsVisible = !pinsVisible;
        nav.setPinsVisible(pinsVisible);
        hud.setPinsButtonState(pinsVisible);
        break;
      case 'h':
      case 'H':
        e.preventDefault();
        hudHidden = !hudHidden;
        hud.setHudHiddenState(hudHidden);
        break;
      default:
        if (/^[1-9]$/.test(e.key)) {
          e.preventDefault();
          selectPeakByIndex(Number(e.key) - 1);
        }
        break;
    }
  });

  // 11. Resize handling
  function applyDpr(nextDpr) {
    activeDpr = nextDpr;
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    mountainMat.setDpr(nextDpr);
  }

  function handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const nextMax = Math.min(window.devicePixelRatio || 1, 1.5);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyDpr(Math.min(activeDpr, nextMax));
  }
  window.addEventListener('resize', handleResize);

  // 12. Animation & Telemetry Loop
  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsAccum = 0;
  let smoothFrameMs = 16.6;
  let lowFpsStreak = 0;
  let highFpsStreak = 0;

  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - lastTime) * 0.001, 0.1);
    const frameMs = now - lastTime;
    lastTime = now;

    if (followLocalTime) {
      applySolarMinute(getLocalMinute());
    }

    cinema.update(dt);
    nav.update(dt, window.innerWidth, window.innerHeight);
    sky.skyMesh.position.copy(camera.position);

    if (useBloomPipeline) {
      renderPipeline.render();
    } else {
      renderer.render(scene, camera);
    }

    // Update telemetry ~3x/sec
    fpsFrames++;
    fpsAccum += dt;
    smoothFrameMs = smoothFrameMs * 0.9 + frameMs * 0.1;

    if (fpsAccum >= 0.35) {
      const fps = Math.round(fpsFrames / fpsAccum);
      const currentMaxDpr = Math.min(window.devicePixelRatio || 1, 1.5);

      // Adaptive resolution scaling if GPU struggles
      if (smoothFrameMs > 26 && activeDpr > 0.85) {
        lowFpsStreak++;
        highFpsStreak = 0;
        if (lowFpsStreak >= 2) {
          applyDpr(Math.max(0.85, Number((activeDpr - 0.25).toFixed(2))));
          lowFpsStreak = 0;
        }
      } else if (smoothFrameMs < 17.5 && activeDpr < currentMaxDpr) {
        highFpsStreak++;
        lowFpsStreak = 0;
        if (highFpsStreak >= 6) {
          applyDpr(Math.min(currentMaxDpr, Number((activeDpr + 0.25).toFixed(2))));
          highFpsStreak = 0;
        }
      } else {
        lowFpsStreak = 0;
        highFpsStreak = 0;
      }

      const activePeak = peaks[activePeakIndex];
      hud.setTelemetry({
        fps,
        frameMs: smoothFrameMs,
        width: Math.round(window.innerWidth * activeDpr),
        height: Math.round(window.innerHeight * activeDpr),
        distanceKm: nav.getActiveDistance() * 0.1,
        rangeLabel: isOverview ? 'All 14' : activePeak.range
      });
      fpsFrames = 0;
      fpsAccum = 0;
    }
  });
}

init().catch((err) => {
  console.error('Failed to initialize 14 Eight-Thousanders WebGPU scene:', err);
});
