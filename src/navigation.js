import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { WORLD_W, WORLD_D, OVERVIEW_CAMERA } from './peaks.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createNavigationController({
  camera,
  domElement,
  peaks,
  pinsLayer,
  sampleHeightAt,
  onSelectPeak,
  onOverview
}) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.068;
  controls.screenSpacePanning = false;
  controls.minDistance = 3.5;
  controls.maxDistance = 280;
  controls.maxPolarAngle = Math.PI * 0.482;
  controls.minPolarAngle = 0.07;
  controls.rotateSpeed = 0.72;
  controls.panSpeed = 0.85;
  controls.zoomSpeed = 1.0;

  let flight = null;
  const pressedKeys = new Set();

  // Build clickable 3D summit marker elements
  const pinMap = new Map();
  const frag = document.createDocumentFragment();

  for (const peak of peaks) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'summit-pin';
    btn.dataset.peakId = peak.id;
    btn.setAttribute('aria-label', `Fly to ${peak.name}, ${peak.elevation} meters`);
    btn.innerHTML =
      `<span class="pin-rank">${peak.rank}</span>` +
      `<span class="pin-name">${peak.name}</span>` +
      `<span class="pin-elev">${peak.elevation.toLocaleString()}m</span>`;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      flyToPeak(peak);
      onSelectPeak?.(peak);
    });

    frag.appendChild(btn);
    pinMap.set(peak.id, { peak, el: btn });
  }
  pinsLayer.appendChild(frag);

  function cancelFlight() {
    flight = null;
  }

  domElement.addEventListener('pointerdown', cancelFlight);
  domElement.addEventListener('wheel', cancelFlight, { passive: true });

  function getPeakFraming(peak) {
    const target = new THREE.Vector3(peak.worldX, peak.worldY * 0.54, peak.worldZ);
    const { yaw, pitch, distance } = peak.view;
    const cosP = Math.cos(pitch);
    const camPos = new THREE.Vector3(
      target.x + Math.sin(yaw) * cosP * distance,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * cosP * distance
    );
    return { target, camPos };
  }

  function getOverviewFraming() {
    const target = new THREE.Vector3(...OVERVIEW_CAMERA.target);
    const { yaw, pitch, distance } = OVERVIEW_CAMERA;
    const cosP = Math.cos(pitch);
    const camPos = new THREE.Vector3(
      target.x + Math.sin(yaw) * cosP * distance,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * cosP * distance
    );
    return { target, camPos };
  }

  function startFlight(destTarget, destPos) {
    const startTarget = controls.target.clone();
    const startPos = camera.position.clone();
    const dist = startTarget.distanceTo(destTarget);
    const duration = Math.min(1.5, Math.max(0.65, 0.55 + dist * 0.0065));
    const arcLift = Math.min(26, dist * 0.14);

    flight = {
      startTarget,
      startPos,
      destTarget,
      destPos,
      elapsed: 0,
      duration,
      arcLift
    };
  }

  function jumpToPeakImmediate(peak) {
    const { target, camPos } = getPeakFraming(peak);
    controls.target.copy(target);
    camera.position.copy(camPos);
    controls.update();
    setActivePin(peak.id);
  }

  function jumpToOverviewImmediate() {
    const { target, camPos } = getOverviewFraming();
    controls.target.copy(target);
    camera.position.copy(camPos);
    controls.update();
    setActivePin(null);
  }

  function flyToPeak(peak) {
    const { target, camPos } = getPeakFraming(peak);
    startFlight(target, camPos);
    setActivePin(peak.id);
  }

  function flyToOverview() {
    const { target, camPos } = getOverviewFraming();
    startFlight(target, camPos);
    setActivePin(null);
    onOverview?.();
  }

  let pinsDirty = true;

  function setActivePin(activeId) {
    for (const [id, entry] of pinMap.entries()) {
      entry.el.classList.toggle('is-active', id === activeId);
    }
    pinsDirty = true;
  }

  function setPinsVisible(visible) {
    pinsLayer.classList.toggle('is-hidden', !visible);
    if (visible) pinsDirty = true;
  }

  // Keyboard flight state (WASD / QE)
  const moveKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE']);
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (moveKeys.has(e.code)) {
      cancelFlight();
      pressedKeys.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    pressedKeys.delete(e.code);
  });
  window.addEventListener('blur', () => pressedKeys.clear());

  const fwdVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const deltaVec = new THREE.Vector3();
  const projVec = new THREE.Vector3();

  let lastFloorX = Infinity;
  let lastFloorZ = Infinity;
  let lastTerrainFloor = 1.8;

  const lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const lastTargetPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  let lastViewW = 0;
  let lastViewH = 0;

  function update(dt, width, height) {
    // 1. Active smooth camera flight
    if (flight) {
      flight.elapsed += dt;
      const rawT = Math.min(1, flight.elapsed / flight.duration);
      const t = easeInOutCubic(rawT);

      controls.target.lerpVectors(flight.startTarget, flight.destTarget, t);
      camera.position.lerpVectors(flight.startPos, flight.destPos, t);
      camera.position.y += Math.sin(Math.PI * rawT) * flight.arcLift;

      if (rawT >= 1) {
        flight = null;
      }
    }

    // 2. Smooth WASD/QE free-glide across the range
    if (pressedKeys.size > 0) {
      const speed = (pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight') ? 75 : 36) * dt;
      camera.getWorldDirection(fwdVec);
      fwdVec.y = 0;
      if (fwdVec.lengthSq() > 1e-6) fwdVec.normalize();
      rightVec.crossVectors(fwdVec, camera.up).normalize();

      deltaVec.set(0, 0, 0);
      if (pressedKeys.has('KeyW')) deltaVec.addScaledVector(fwdVec, speed);
      if (pressedKeys.has('KeyS')) deltaVec.addScaledVector(fwdVec, -speed);
      if (pressedKeys.has('KeyD')) deltaVec.addScaledVector(rightVec, speed);
      if (pressedKeys.has('KeyA')) deltaVec.addScaledVector(rightVec, -speed);
      if (pressedKeys.has('KeyE')) deltaVec.y += speed * 0.65;
      if (pressedKeys.has('KeyQ')) deltaVec.y -= speed * 0.65;

      camera.position.add(deltaVec);
      controls.target.add(deltaVec);
    }

    // 3. Clamp target inside range & protect camera from clipping under terrain
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -WORLD_W * 0.48, WORLD_W * 0.48);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -WORLD_D * 0.48, WORLD_D * 0.48);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 56);

    controls.update();

    if (camera.position.y < 44) {
      if (
        Math.abs(camera.position.x - lastFloorX) > 0.08 ||
        Math.abs(camera.position.z - lastFloorZ) > 0.08
      ) {
        lastFloorX = camera.position.x;
        lastFloorZ = camera.position.z;
        lastTerrainFloor = sampleHeightAt(lastFloorX, lastFloorZ) + 1.8;
      }
      if (camera.position.y < lastTerrainFloor) {
        camera.position.y = lastTerrainFloor;
      }
    }

    // 4. Project all 14 summit markers only when camera or viewport changes
    const camMoved =
      pinsDirty ||
      width !== lastViewW ||
      height !== lastViewH ||
      camera.position.distanceToSquared(lastCamPos) > 1e-6 ||
      controls.target.distanceToSquared(lastTargetPos) > 1e-6;

    if (camMoved && !pinsLayer.classList.contains('is-hidden')) {
      lastCamPos.copy(camera.position);
      lastTargetPos.copy(controls.target);
      lastViewW = width;
      lastViewH = height;
      pinsDirty = false;
      camera.updateMatrixWorld();

      const visiblePins = [];
      for (const { peak, el } of pinMap.values()) {
        projVec.set(peak.worldX, peak.worldY + 1.1, peak.worldZ);
        const dist = projVec.distanceTo(camera.position);
        projVec.project(camera);

        const inFront = projVec.z >= -1 && projVec.z <= 1;
        const sx = (projVec.x * 0.5 + 0.5) * width;
        const sy = (-projVec.y * 0.5 + 0.5) * height;
        const inBounds = sx > 24 && sx < width - 24 && sy > 52 && sy < height - 90;

        if (!inFront || !inBounds) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        const isActive = el.classList.contains('is-active');
        visiblePins.push({ el, sx, sy, dist, isActive });
      }

      // Place active & closest pins first, nudging overlapping labels upward cleanly
      visiblePins.sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return a.dist - b.dist;
      });

      const placed = [];
      for (const pin of visiblePins) {
        let ny = pin.sy;
        for (let step = 0; step < 3; step++) {
          const collides = placed.some(
            (p) => Math.abs(p.sx - pin.sx) < 155 && Math.abs(p.sy - ny) < 28
          );
          if (!collides) break;
          ny -= 26;
        }
        placed.push({ sx: pin.sx, sy: ny });

        const fade = THREE.MathUtils.clamp(1.15 - pin.dist / 280, 0.48, 1.0);
        const scale = THREE.MathUtils.clamp(1.04 - pin.dist / 480, 0.84, 1.0);
        pin.el.style.opacity = String(fade);
        pin.el.style.pointerEvents = 'auto';
        pin.el.style.transform = `translate3d(${pin.sx.toFixed(1)}px, ${ny.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      }
    }
  }

  function getActiveDistance() {
    return camera.position.distanceTo(controls.target);
  }

  return {
    controls,
    jumpToPeakImmediate,
    jumpToOverviewImmediate,
    flyToPeak,
    flyToOverview,
    setActivePin,
    setPinsVisible,
    update,
    getActiveDistance
  };
}
