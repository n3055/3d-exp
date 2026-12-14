import * as THREE from 'three/webgpu';
import {
  Fn,
  uniform,
  float,
  vec3,
  vec4,
  positionLocal,
  normalize,
  dot,
  mix,
  clamp,
  smoothstep,
  pow,
  max,
  floor,
  fract
} from 'three/tsl';

function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Compute sun/moon vectors and atmospheric phase weights from minute-of-day [0..1440).
 */
export function computeSolarState(minute) {
  const hourOffset = minute / 60 - 12; // -12..+12 (0 = noon)
  const absH = Math.abs(hourOffset);

  const day = 1 - smoothstepJS(4.4, 6.5, absH);
  const golden = Math.max(0, (1 - smoothstepJS(6.2, 7.6, absH)) - day);
  const night = smoothstepJS(7.4, 9.0, absH);
  const twilight = Math.max(0, 1 - day - golden - night);

  const angle = (hourOffset * Math.PI) / 12;
  // Himalayan summer/spring solar arc (~13.7h daylight, so 05:30 & 18:00 catch crisp low sun!)
  const sx = -Math.sin(angle);
  const sy = Math.cos(angle) * 0.86 + 0.14;
  const sz = Math.cos(angle) * 0.34 + 0.16;
  const sLen = Math.hypot(sx, sy, sz);
  const sunDir = new THREE.Vector3(sx / sLen, sy / sLen, sz / sLen);

  // Moon offset across the night sky
  const moonAngle = angle + Math.PI * 0.92;
  const mx = -Math.sin(moonAngle);
  const my = Math.cos(moonAngle) * 0.72 + 0.18;
  const mz = -0.25;
  const mLen = Math.hypot(mx, my, mz);
  const moonDir = new THREE.Vector3(mx / mLen, my / mLen, mz / mLen);

  // Rich Himalayan high-altitude Rayleigh sky palette
  const skyZenith = new THREE.Color().setRGB(
    0.015 + 0.055 * day + 0.095 * golden + 0.035 * twilight,
    0.032 + 0.215 * day + 0.135 * golden + 0.058 * twilight,
    0.088 + 0.560 * day + 0.320 * golden + 0.195 * twilight
  );

  const skyHorizon = new THREE.Color().setRGB(
    0.042 + 0.420 * day + 0.580 * golden + 0.220 * twilight,
    0.075 + 0.590 * day + 0.390 * golden + 0.190 * twilight,
    0.155 + 0.800 * day + 0.440 * golden + 0.340 * twilight
  );

  return {
    minute,
    sunDir,
    moonDir,
    phase: new THREE.Vector4(day, golden, twilight, night),
    skyZenith,
    skyHorizon,
    isLightTone: day + golden * 0.6 > 0.48
  };
}

/**
 * Create purely mathematical TSL Sky Dome + shared solar uniforms.
 */
export function createSkySystem() {
  const uSunDir = uniform(new THREE.Vector3(0, 1, 0));
  const uMoonDir = uniform(new THREE.Vector3(0, -1, 0));
  const uPhase = uniform(new THREE.Vector4(1, 0, 0, 0));
  const uSkyZenith = uniform(new THREE.Color(0x113d8f));
  const uSkyHorizon = uniform(new THREE.Color(0x6ba2db));

  const hash3 = Fn(([p]) => {
    const q = fract(p.mul(vec3(0.1031, 0.1030, 0.0973)));
    const d = dot(q, q.yzx.add(33.33));
    return fract(q.x.add(q.y).add(d).mul(q.z.add(d)));
  });

  const skyMat = new THREE.MeshBasicNodeMaterial();
  skyMat.side = THREE.BackSide;
  skyMat.depthWrite = false;
  skyMat.toneMapped = false;

  skyMat.colorNode = Fn(() => {
    const dir = normalize(positionLocal);
    const up = clamp(dir.y, 0.0, 1.0);

    // High-altitude crisp Rayleigh sky curve
    const horizonCurve = pow(float(1.0).sub(up), 2.8);
    const col = mix(uSkyZenith, uSkyHorizon, horizonCurve).toVar();

    // Directional solar Mie glow (warm near the sun, clean cerulean opposite)
    const sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    const dayVis = smoothstep(-0.14, 0.16, uSunDir.y);
    const sunWarmth = mix(
      vec3(1.0, 0.44, 0.18),
      vec3(1.0, 0.96, 0.86),
      smoothstep(0.0, 0.36, uSunDir.y)
    );
    const horizonBand = pow(float(1.0).sub(up), 3.0);
    const mieHalo = pow(sunDot, 4.0).mul(0.28).mul(horizonBand.add(0.35)).add(pow(sunDot, 36.0).mul(0.55));
    col.addAssign(sunWarmth.mul(mieHalo).mul(dayVis));

    // Crisp sun disc
    const sunDisc = smoothstep(0.99945, 0.99982, sunDot).mul(dayVis);
    col.addAssign(sunWarmth.mul(sunDisc).mul(2.8));

    // Moon glow & disc during night/twilight
    const moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
    const moonVis = uPhase.w.add(uPhase.z.mul(0.6)).mul(smoothstep(-0.08, 0.15, uMoonDir.y));
    const moonHalo = pow(moonDot, 22.0).mul(0.14);
    const moonDisc = smoothstep(0.99958, 0.99985, moonDot);
    col.addAssign(vec3(0.76, 0.86, 1.0).mul(moonHalo.add(moonDisc.mul(1.4))).mul(moonVis));

    // Procedural mathematical starfield at night
    const starGrid = floor(dir.mul(290.0));
    const starRand = hash3(starGrid);
    const starCell = fract(dir.mul(290.0)).sub(0.5);
    const starDist = starCell.length();
    const starSpot = smoothstep(0.30, 0.04, starDist).mul(smoothstep(0.986, 0.999, starRand));
    const starFade = uPhase.w.mul(smoothstep(0.02, 0.32, up));
    col.addAssign(vec3(0.86, 0.92, 1.0).mul(starSpot).mul(starFade).mul(1.5));

    // Gentle below-horizon fade matching terrain border haze
    const below = smoothstep(-0.01, -0.35, dir.y);
    col.assign(mix(col, uSkyHorizon.mul(0.78), below));

    return col;
  })();

  const skyGeo = new THREE.SphereGeometry(520, 48, 32);
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;

  function update(solarState) {
    uSunDir.value.copy(solarState.sunDir);
    uMoonDir.value.copy(solarState.moonDir);
    uPhase.value.copy(solarState.phase);
    uSkyZenith.value.copy(solarState.skyZenith);
    uSkyHorizon.value.copy(solarState.skyHorizon);
  }

  return {
    skyMesh,
    uniforms: { uSunDir, uMoonDir, uPhase, uSkyZenith, uSkyHorizon },
    update
  };
}
