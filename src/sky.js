import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  uniform,
  float,
  vec2,
  vec3,
  vec4,
  positionLocal,
  normalize,
  dot,
  length,
  mix,
  clamp,
  smoothstep,
  pow,
  exp,
  abs,
  sin,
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
    0.014 + 0.052 * day + 0.092 * golden + 0.032 * twilight,
    0.030 + 0.210 * day + 0.130 * golden + 0.054 * twilight,
    0.086 + 0.565 * day + 0.325 * golden + 0.195 * twilight
  );

  const skyHorizon = new THREE.Color().setRGB(
    0.038 + 0.410 * day + 0.590 * golden + 0.215 * twilight,
    0.070 + 0.585 * day + 0.385 * golden + 0.185 * twilight,
    0.150 + 0.805 * day + 0.435 * golden + 0.345 * twilight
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
 * Shared analytical Rayleigh + Henyey-Greenstein Mie atmospheric scattering model
 * used by both the sky dome and terrain aerial perspective for seamless horizon blending.
 */
export const computeSkyScattering = Fn(([dir, uSunDir, uPhase, uSkyZenith, uSkyHorizon]) => {
  const sunDir = normalize(uSunDir);
  const up = clamp(dir.y, 0.0, 1.0);
  const cosTheta = dot(dir, sunDir);

  // Kasten-style optical airmass curve (thicker Rayleigh scattering toward horizon)
  const airmass = float(1.0).div(up.add(0.145));
  const rayleighDepth = float(1.0).sub(exp(airmass.mul(-0.24)));
  const rayleighPhase = float(0.75).mul(float(1.0).add(cosTheta.mul(cosTheta)));

  const baseSky = mix(uSkyZenith, uSkyHorizon, clamp(rayleighDepth, 0.0, 1.0)).toVar();
  // Subtle Rayleigh back/side-scatter enrichment near zenith & anti-solar sky
  baseSky.mulAssign(mix(float(0.90), float(1.10), clamp(rayleighPhase.sub(0.75).mul(0.9), 0.0, 1.0)));

  // Henyey-Greenstein Mie forward scattering (g = 0.76)
  const g = float(0.76);
  const g2 = float(0.76 * 0.76);
  const hgDenom = max(float(1.0).add(g2).sub(cosTheta.mul(2.0 * 0.76)), 0.004);
  const mieHG = float(1.0 - 0.76 * 0.76).div(pow(hgDenom, 1.5)).mul(0.085);

  const dayVis = smoothstep(-0.16, 0.16, sunDir.y);
  const lowSunBoost = float(1.0).add(smoothstep(0.35, -0.02, sunDir.y).mul(1.55));
  const sunWarmth = mix(
    vec3(1.0, 0.44, 0.16),
    vec3(1.0, 0.96, 0.87),
    smoothstep(0.0, 0.36, sunDir.y)
  );
  const horizonScatter = exp(up.mul(-4.2)).mul(0.45).add(0.55);
  baseSky.addAssign(sunWarmth.mul(mieHG).mul(lowSunBoost).mul(horizonScatter).mul(dayVis));

  // Twilight Belt of Venus (anti-solar rose band) & Earth shadow band at dawn/dusk
  const duskWeight = clamp(uPhase.y.mul(0.85).add(uPhase.z), 0.0, 1.0);
  const antiSolar = smoothstep(0.25, -0.85, cosTheta);
  const beltBand = exp(pow(up.sub(0.095).mul(9.5), 2.0).negate()).mul(antiSolar).mul(duskWeight);
  baseSky.addAssign(vec3(0.56, 0.25, 0.42).mul(beltBand).mul(0.48));

  const earthShadow = smoothstep(0.085, 0.0, up).mul(antiSolar).mul(duskWeight);
  baseSky.assign(mix(baseSky, uSkyZenith.mul(0.55).add(vec3(0.02, 0.03, 0.08)), earthShadow.mul(0.55)));

  // Smooth ground/below-horizon atmospheric blend
  const below = smoothstep(-0.01, -0.35, dir.y);
  return mix(baseSky, uSkyHorizon.mul(0.76), below);
});

// Smooth 3D value noise for Milky Way dust clouds & distant horizon skyline
const hash31Sky = Fn(([p]) => {
  const q = fract(p.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();
  q.addAssign(dot(q, q.yzx.add(33.33)));
  return fract(q.x.add(q.y).mul(q.z));
});

const noise3Sky = Fn(([p]) => {
  const i = floor(p);
  const f = fract(p);
  const u = f.mul(f).mul(f.mul(-2.0).add(3.0));
  return mix(
    mix(
      mix(hash31Sky(i), hash31Sky(i.add(vec3(1.0, 0.0, 0.0))), u.x),
      mix(hash31Sky(i.add(vec3(0.0, 1.0, 0.0))), hash31Sky(i.add(vec3(1.0, 1.0, 0.0))), u.x),
      u.y
    ),
    mix(
      mix(hash31Sky(i.add(vec3(0.0, 0.0, 1.0))), hash31Sky(i.add(vec3(1.0, 0.0, 1.0))), u.x),
      mix(hash31Sky(i.add(vec3(0.0, 1.0, 1.0))), hash31Sky(i.add(vec3(1.0, 1.0, 1.0))), u.x),
      u.y
    ),
    u.z
  );
});

const skylineRidge = Fn(([horizDir, freq, seed]) => {
  const p = vec3(horizDir.x.mul(freq), seed, horizDir.y.mul(freq)).toVar();
  const sum = float(0.0).toVar();
  const amp = float(0.55).toVar();
  for (let i = 0; i < 4; i++) {
    const n = noise3Sky(p);
    const ridge = float(1.0).sub(abs(n.mul(2.0).sub(1.0)));
    sum.addAssign(ridge.mul(ridge).mul(amp));
    p.mulAssign(2.07);
    p.addAssign(vec3(11.3, 4.7, 17.9));
    amp.mulAssign(0.48);
  }
  return sum;
});

/**
 * 360° layered distant Himalayan-Karakoram skyline silhouettes along the horizon.
 * Shared by both sky dome and terrain far-border blend for zero horizon seam.
 */
export const applyDistantSkyline = Fn(([dir, baseCol, uSunDir, uPhase, uSkyZenith, uSkyHorizon]) => {
  const outCol = vec3(baseCol).toVar();
  If(dir.y.greaterThan(-0.06).and(dir.y.lessThan(0.09)), () => {
    const sunDir = normalize(uSunDir);
    const dayVis = smoothstep(-0.16, 0.16, sunDir.y);
    const sunWarmth = mix(
      vec3(1.0, 0.44, 0.16),
      vec3(1.0, 0.96, 0.87),
      smoothstep(0.0, 0.36, sunDir.y)
    );
    const horizDir = normalize(vec2(dir.x, dir.z));
    const farPeakH = skylineRidge(horizDir, float(4.2), float(3.1)).mul(0.062).sub(0.012);
    const midPeakH = skylineRidge(horizDir, float(6.8), float(19.7)).mul(0.044).sub(0.016);

    const mistBase = smoothstep(-0.022, 0.012, dir.y);
    const farMask = smoothstep(farPeakH.add(0.0035), farPeakH.sub(0.0025), dir.y).mul(mistBase);
    const midMask = smoothstep(midPeakH.add(0.003), midPeakH.sub(0.0025), dir.y).mul(mistBase);

    const sunSil = pow(max(dot(dir, sunDir), 0.0), 3.0).mul(dayVis);
    const farRidgeCol = mix(
      mix(uSkyHorizon.mul(0.72), uSkyZenith.mul(0.62).add(uSkyHorizon.mul(0.32)), 0.45),
      sunWarmth.mul(0.55),
      sunSil.mul(0.5)
    ).mul(mix(float(1.0), float(0.28), uPhase.w));

    const midRidgeCol = mix(
      mix(uSkyHorizon.mul(0.56), uSkyZenith.mul(0.55).add(vec3(0.04, 0.07, 0.13)), 0.55),
      sunWarmth.mul(0.38),
      sunSil.mul(0.4)
    ).mul(mix(float(1.0), float(0.22), uPhase.w));

    outCol.assign(mix(outCol, farRidgeCol, farMask.mul(0.82)));
    outCol.assign(mix(outCol, midRidgeCol, midMask.mul(0.90)));
  });
  return outCol;
});

/**
 * Create purely mathematical TSL Sky Dome (Rayleigh/Mie scattering, 360° distant skyline,
 * multi-magnitude color-accurate stars & Milky Way) + shared solar uniforms.
 */
export function createSkySystem() {
  const uSunDir = uniform(new THREE.Vector3(0, 1, 0));
  const uMoonDir = uniform(new THREE.Vector3(0, -1, 0));
  const uPhase = uniform(new THREE.Vector4(1, 0, 0, 0));
  const uSkyZenith = uniform(new THREE.Color(0x113d8f));
  const uSkyHorizon = uniform(new THREE.Color(0x6ba2db));

  const hash33 = Fn(([p]) => {
    const p3 = fract(p.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();
    p3.addAssign(dot(p3, p3.yxz.add(33.33)));
    return fract(p3.xxy.add(p3.yxx).mul(p3.zyx));
  });

  const starLayer = Fn(([dir, scale, threshold, brightness]) => {
    const p = dir.mul(scale);
    const cell = floor(p);
    const local = fract(p).sub(0.5);
    const rnd = hash33(cell);

    // Randomize position within cell to break any Cartesian grid regularity
    const jitter = rnd.sub(0.5).mul(0.56);
    const dist = length(local.sub(jitter));

    const mag = hash31Sky(cell.add(vec3(17.3, 41.9, 73.1)));
    const active = smoothstep(threshold, 1.0, mag);

    // Sharp pinpoint core + delicate optical bloom halo
    const core = exp(dist.mul(dist).mul(-115.0));
    const halo = exp(dist.mul(dist).mul(-26.0)).mul(0.22);

    // Realistic stellar blackbody color tint (warm K-giant -> white -> blue-white O/B)
    const temp = rnd.z;
    const warmCol = vec3(1.0, 0.78, 0.56);
    const midCol = vec3(0.95, 0.97, 1.0);
    const coolCol = vec3(0.70, 0.84, 1.0);
    const starCol = mix(
      mix(warmCol, midCol, smoothstep(0.0, 0.55, temp)),
      coolCol,
      smoothstep(0.55, 1.0, temp)
    );

    return starCol.mul(core.add(halo)).mul(active).mul(brightness);
  });

  const skyMat = new THREE.MeshBasicNodeMaterial();
  skyMat.side = THREE.BackSide;
  skyMat.depthWrite = false;
  skyMat.toneMapped = false;

  skyMat.colorNode = Fn(() => {
    const dir = normalize(positionLocal);
    const sunDir = normalize(uSunDir);
    const moonDir = normalize(uMoonDir);
    const up = clamp(dir.y, 0.0, 1.0);

    const col = computeSkyScattering(dir, uSunDir, uPhase, uSkyZenith, uSkyHorizon).toVar();

    // Crisp sun disc + intense inner solar corona
    const sunDot = max(dot(dir, sunDir), 0.0);
    const dayVis = smoothstep(-0.14, 0.16, sunDir.y);
    const sunWarmth = mix(
      vec3(1.0, 0.44, 0.16),
      vec3(1.0, 0.96, 0.87),
      smoothstep(0.0, 0.36, sunDir.y)
    );
    const corona = pow(sunDot, 48.0).mul(0.45);
    const sunDisc = smoothstep(0.99942, 0.99982, sunDot);
    col.addAssign(sunWarmth.mul(corona.add(sunDisc.mul(3.2))).mul(dayVis));

    // Moon glow & disc during night/twilight
    const moonDot = max(dot(dir, moonDir), 0.0);
    const moonVis = uPhase.w.add(uPhase.z.mul(0.6)).mul(smoothstep(-0.08, 0.15, moonDir.y));
    const moonHalo = pow(moonDot, 22.0).mul(0.16);
    const moonDisc = smoothstep(0.99958, 0.99985, moonDot);
    col.addAssign(vec3(0.76, 0.86, 1.0).mul(moonHalo.add(moonDisc.mul(1.5))).mul(moonVis));

    // Rich Himalayan Night Sky: Milky Way galactic arc + 3-tier starfield (skipped by day)
    const nightVis = clamp(uPhase.w.add(uPhase.z.mul(0.55)), 0.0, 1.0);
    If(nightVis.greaterThan(0.01).and(dir.y.greaterThan(-0.02)), () => {
      const horizonClear = smoothstep(0.0, 0.22, up);

      // Tilted Milky Way galactic plane + dark dust rift
      const galNormal = normalize(vec3(0.42, 0.56, -0.71));
      const galLat = abs(dot(dir, galNormal));
      const galPlane = exp(galLat.mul(galLat).mul(-12.5));
      const cloudNoise = noise3Sky(dir.mul(4.2)).mul(0.65).add(noise3Sky(dir.mul(9.5)).mul(0.35));
      const dustRift = smoothstep(0.0, 0.11, galLat.add(cloudNoise.sub(0.5).mul(0.08)));
      const mwGlow = galPlane.mul(cloudNoise).mul(dustRift).mul(horizonClear).mul(uPhase.w);
      col.addAssign(vec3(0.18, 0.24, 0.40).mul(mwGlow).mul(0.85));

      // 3-tier multi-magnitude stars (bright navigation stars + medium + dense faint stars)
      const sBright = starLayer(dir, float(92.0), float(0.955), float(2.2));
      const sMid = starLayer(dir, float(210.0), float(0.915), float(1.15));
      const faintBoost = float(0.55).add(galPlane.mul(0.9));
      const sFaint = starLayer(dir, float(390.0), float(0.865), float(0.55).mul(faintBoost));

      // Brightest stars emerge during twilight; full starfield emerges into night
      const starVis = uPhase.w.add(uPhase.z.mul(0.42)).mul(horizonClear);
      col.addAssign(sBright.mul(starVis));
      col.addAssign(sMid.add(sFaint).mul(uPhase.w.add(uPhase.z.mul(0.18))).mul(horizonClear));
    });

    // 360° Distant Himalayan-Karakoram Skyline Silhouettes
    col.assign(applyDistantSkyline(dir, col, uSunDir, uPhase, uSkyZenith, uSkyHorizon));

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
