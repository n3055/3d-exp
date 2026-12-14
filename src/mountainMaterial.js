import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  Loop,
  uniform,
  texture,
  textureLevel,
  float,
  vec2,
  vec3,
  positionLocal,
  positionWorld,
  cameraPosition,
  screenCoordinate,
  fwidth,
  floor,
  fract,
  mod,
  abs,
  sin,
  dot,
  normalize,
  length,
  mix,
  clamp,
  smoothstep,
  pow,
  exp,
  max,
  min
} from 'three/tsl';
import { WORLD_W, WORLD_D, BASE_ELEVATION_M, METERS_PER_UNIT } from './peaks.js';
import { TEX_W, TEX_H } from './terrain.js';

export const EFFECT_PRESETS = [
  { id: 'natural', label: 'Natural', mode: 0, strength: 0, dither: 0 },
  { id: 'glow', label: 'Glow', mode: 1, strength: 85, dither: 0 },
  { id: 'contours', label: 'Contours', mode: 2, strength: 80, dither: 0 },
  { id: 'dither', label: 'Dither', mode: 3, strength: 100, dither: 0 },
  { id: 'mix', label: 'Mix', mode: 4, strength: 85, dither: 50 },
  { id: 'etching', label: 'Etching', mode: 5, strength: 92, dither: 0 }
];

export function createMountainMaterial(terrainTexture, skyUniforms) {
  const uMode = uniform(0, 'int');
  const uStrength = uniform(0.0);
  const uDither = uniform(0.0);
  const uDpr = uniform(Math.min(window.devicePixelRatio || 1, 2));

  const texNode = texture(terrainTexture);

  const worldToUV = (xz) => {
    return vec2(
      xz.x.div(WORLD_W).add(0.5),
      xz.y.div(WORLD_D).add(0.5)
    );
  };

  const hash2 = Fn(([p]) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123)));
  const hash3 = Fn(([p]) => fract(sin(dot(p, vec3(127.1, 311.7, 74.7))).mul(43758.5453123)));

  const noise2 = Fn(([p]) => {
    const i = floor(p);
    const f = fract(p);
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0));
    return mix(
      mix(hash2(i), hash2(i.add(vec2(1.0, 0.0))), u.x),
      mix(hash2(i.add(vec2(0.0, 1.0))), hash2(i.add(vec2(1.0, 1.0))), u.x),
      u.y
    );
  });

  // Smooth 3D quintic value noise so steep cliffs never stretch textures vertically
  const noise3 = Fn(([p]) => {
    const i = floor(p);
    const f = fract(p);
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0));

    const n000 = hash3(i);
    const n100 = hash3(i.add(vec3(1.0, 0.0, 0.0)));
    const n010 = hash3(i.add(vec3(0.0, 1.0, 0.0)));
    const n110 = hash3(i.add(vec3(1.0, 1.0, 0.0)));
    const n001 = hash3(i.add(vec3(0.0, 0.0, 1.0)));
    const n101 = hash3(i.add(vec3(1.0, 0.0, 1.0)));
    const n011 = hash3(i.add(vec3(0.0, 1.0, 1.0)));
    const n111 = hash3(i.add(vec3(1.0, 1.0, 1.0)));

    const nx00 = mix(n000, n100, u.x);
    const nx10 = mix(n010, n110, u.x);
    const nx01 = mix(n001, n101, u.x);
    const nx11 = mix(n011, n111, u.x);

    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
  });

  /**
   * 6-octave distance-adaptive 3D rock & strata detail.
   * Uses 3D coordinates (x, y*1.1, z) so vertical walls have crisp horizontal
   * rock beds & vertical dihedral cracks instead of stretched 2D loops.
   */
  const rockDetail3D = Fn(([posIn, viewDist]) => {
    const p = vec3(posIn.x, posIn.y.mul(1.12), posIn.z).toVar();
    const sum = float(0.0).toVar();
    const amp = float(0.44).toVar();
    const cutoff = float(190.0).toVar();

    Loop(6, () => {
      const n = noise3(p);
      // Smooth FBM blended with gentle ridge crease (eliminates lattice stair-stepping at high zoom)
      const ridge = float(1.0).sub(abs(n.mul(2.0).sub(1.0)));
      const blended = mix(n, ridge, 0.55);
      const lodWeight = smoothstep(cutoff, cutoff.mul(0.20), viewDist);
      sum.addAssign(blended.mul(amp).mul(lodWeight));

      // Full 3D rotation across X, Y, Z to eliminate horizontal lattice artifacts
      const nx = p.x.mul(1.62).sub(p.z.mul(1.16)).add(p.y.mul(0.38));
      const ny = p.y.mul(1.74).sub(p.x.mul(0.42)).add(p.z.mul(0.32));
      const nz = p.x.mul(1.14).add(p.z.mul(1.58)).sub(p.y.mul(0.44));
      p.assign(vec3(nx, ny, nz).add(vec3(11.3, 5.7, 19.1)));
      amp.mulAssign(0.52);
      cutoff.mulAssign(0.50);
    });

    return sum;
  });

  /**
   * Crisp high-resolution wind-packed sastrugi & snow grain for snowfields.
   */
  const snowDetailHR = Fn(([pos3, viewDist]) => {
    const xz = pos3.xz;
    const warp = noise2(xz.mul(0.55)).mul(2.4);
    const wave = sin(xz.x.mul(1.95).add(xz.y.mul(0.75)).add(warp)).mul(0.5).add(0.5);
    const fine1 = noise3(pos3.mul(3.8)).mul(smoothstep(90.0, 14.0, viewDist));
    const fine2 = noise3(pos3.mul(14.0)).mul(smoothstep(34.0, 5.0, viewDist));
    return wave.mul(0.42).add(fine1.mul(0.35)).add(fine2.mul(0.23));
  });

  // 4x4 Ordered Bayer matrix purely in math
  const bayer2 = Fn(([x, y]) => {
    const xr = mod(x, 2.0);
    const yr = mod(y, 2.0);
    const xorr = abs(xr.sub(yr));
    return xorr.mul(2.0).add(yr);
  });

  const bayer4 = Fn(([coord]) => {
    const x0 = floor(mod(coord.x, 2.0));
    const y0 = floor(mod(coord.y, 2.0));
    const x1 = floor(mod(floor(coord.x.mul(0.5)), 2.0));
    const y1 = floor(mod(floor(coord.y.mul(0.5)), 2.0));
    const v = bayer2(x0, y0).mul(4.0).add(bayer2(x1, y1));
    return v.add(0.5).div(16.0);
  });

  const contourLine = Fn(([val, widthPx]) => {
    const fw = max(fwidth(val), 0.00008);
    const dist = abs(fract(val.add(0.5)).sub(0.5)).div(fw);
    const line = float(1.0).sub(smoothstep(widthPx.sub(0.55), widthPx.add(0.55), dist));
    const aliasFade = float(1.0).sub(smoothstep(0.28, 0.72, fw));
    return line.mul(aliasFade);
  });

  const hatchLine = Fn(([coord, density, thickness]) => {
    const scaled = coord.mul(density);
    const fw = max(fwidth(scaled), 0.001).mul(0.65);
    const dist = abs(fract(scaled).sub(0.5)).sub(thickness.mul(0.5));
    return float(1.0).sub(smoothstep(fw.negate(), fw, dist));
  });

  const material = new THREE.MeshBasicNodeMaterial();

  material.positionNode = Fn(() => {
    const uvPos = worldToUV(positionLocal.xz);
    const h = textureLevel(terrainTexture, uvPos, 0).r;
    const micro = noise2(positionLocal.xz.mul(1.25)).sub(0.5).mul(0.24).mul(smoothstep(5.0, 26.0, h));
    return vec3(positionLocal.x, max(0.0, h.add(micro)), positionLocal.z);
  })();

  material.colorNode = Fn(() => {
    const xz = positionWorld.xz;
    const uvPos = worldToUV(xz);
    const sample = texNode.sample(uvPos);

    const h = sample.r;
    const crest = sample.g;
    const gully = sample.b;
    const snowBias = sample.a;

    const viewVec = cameraPosition.sub(positionWorld);
    const viewDist = length(viewVec);
    const viewDir = viewVec.div(max(viewDist, 0.001));

    // Smooth macro normal from 2048x1536 terrain texture
    const du = float(1.0 / TEX_W);
    const dv = float(1.0 / TEX_H);
    const stepX = float(WORLD_W / TEX_W);
    const stepZ = float(WORLD_D / TEX_H);

    const hL = texNode.sample(uvPos.sub(vec2(du, 0.0))).r;
    const hR = texNode.sample(uvPos.add(vec2(du, 0.0))).r;
    const hD = texNode.sample(uvPos.sub(vec2(0.0, dv))).r;
    const hU = texNode.sample(uvPos.add(vec2(0.0, dv))).r;

    const dHx = hR.sub(hL).div(stepX.mul(2.0));
    const dHz = hU.sub(hD).div(stepZ.mul(2.0));
    const macroN = normalize(vec3(dHx.negate(), 1.0, dHz.negate()));
    const macroSlope = float(1.0).sub(clamp(macroN.y, 0.0, 1.0));

    const laplacian = hL.add(hR).add(hD).add(hU).sub(h.mul(4.0));
    const creviceAO = clamp(float(1.0).sub(max(laplacian, 0.0).mul(3.4)), 0.42, 1.0);

    // 3D world-space sample position for steep-cliff-proof rock detail
    const pos3 = vec3(xz.x, h, xz.y);
    const eps = clamp(viewDist.mul(0.0014), 0.004, 0.065);

    const rC = rockDetail3D(pos3.mul(0.95), viewDist);
    const rX = rockDetail3D(pos3.add(vec3(eps, dHx.mul(eps), 0.0)).mul(0.95), viewDist);
    const rZ = rockDetail3D(pos3.add(vec3(0.0, dHz.mul(eps), eps)).mul(0.95), viewDist);

    const sC = snowDetailHR(pos3, viewDist);
    const sX = snowDetailHR(pos3.add(vec3(eps, 0.0, 0.0)), viewDist);
    const sZ = snowDetailHR(pos3.add(vec3(0.0, 0.0, eps)), viewDist);

    const detailElev = h.add(rC.sub(0.38).mul(0.5));
    const elevM = float(BASE_ELEVATION_M).add(detailElev.mul(METERS_PER_UNIT));

    // Regional real-world geological signatures
    const everestRegion = float(1.0).sub(smoothstep(18.0, 42.0, length(xz.sub(vec2(127.0, -5.0)))));
    const k2Region = float(1.0).sub(smoothstep(14.0, 32.0, length(xz.sub(vec2(-134.0, -44.0)))));
    const makaluRegion = float(1.0).sub(smoothstep(12.0, 28.0, length(xz.sub(vec2(156.0, -34.0)))));
    const dhaulagiriRegion = float(1.0).sub(smoothstep(12.0, 28.0, length(xz.sub(vec2(-44.0, 22.0)))));
    const annapurnaRegion = float(1.0).sub(smoothstep(12.0, 30.0, length(xz.sub(vec2(-8.0, 36.0)))));

    // Westerly jet-stream scour vs leeward East snow accumulation
    const eastAspect = clamp(macroN.x, -1.0, 1.0);
    const jetScour = clamp(eastAspect.negate(), 0.0, 1.0).mul(0.14).mul(smoothstep(7400.0, 8700.0, elevM));
    const leewardSnow = clamp(eastAspect, 0.0, 1.0).mul(0.18).mul(everestRegion.add(0.45));

    // Realistic Himalayan snowline: clings on slopes up to ~52° & in gullies, sheds on sheer walls
    const snowLine = smoothstep(4250.0, 5450.0, elevM);
    const slopeKeepSnow = float(1.0).sub(smoothstep(0.28, 0.68, macroSlope));
    const snowScore = snowLine
      .mul(slopeKeepSnow.add(gully.mul(0.50)).add(snowBias.mul(0.26)).add(leewardSnow))
      .sub(crest.mul(0.18))
      .sub(jetScour)
      .add(rC.sub(0.38).mul(0.28));
    const snowMask = smoothstep(0.38, 0.52, snowScore);

    // Strong chiseled granite micro-normals on rock; silky sastrugi on snow
    const rockAmp = smoothstep(0.5, 6.0, h).mul(0.68);
    const snowAmp = float(0.14);
    const rdx = rX.sub(rC).div(eps).mul(rockAmp);
    const rdz = rZ.sub(rC).div(eps).mul(rockAmp);
    const sdx = sX.sub(sC).div(eps).mul(snowAmp);
    const sdz = sZ.sub(sC).div(eps).mul(snowAmp);

    const ndx = mix(rdx, sdx, snowMask);
    const ndz = mix(rdz, sdz, snowMask);
    const n = normalize(vec3(dHx.add(ndx).negate(), 1.0, dHz.add(ndz).negate()));

    const rockFractureShadow = smoothstep(0.10, 0.52, rC);
    const microAO = mix(float(0.60).add(rockFractureShadow.mul(0.40)), float(1.0), snowMask).mul(creviceAO);

    // Geological rock colors per massif
    const baseDark = mix(vec3(0.065, 0.075, 0.095), vec3(0.045, 0.05, 0.065), max(k2Region, makaluRegion));
    const baseLight = mix(vec3(0.21, 0.21, 0.24), vec3(0.32, 0.30, 0.28), dhaulagiriRegion);
    const graniteCol = mix(baseDark, baseLight, clamp(rC.mul(1.35), 0.0, 1.0)).toVar();

    // Everest & Lhotse: Black Band (~7,850m) + ochre Yellow Band (~8,250m)
    const yellowBandMask = float(1.0).sub(smoothstep(0.0, 210.0, abs(elevM.sub(8240.0)))).mul(everestRegion);
    const blackBandMask = float(1.0).sub(smoothstep(0.0, 170.0, abs(elevM.sub(7850.0)))).mul(everestRegion);
    graniteCol.assign(mix(graniteCol, vec3(0.04, 0.045, 0.055), blackBandMask.mul(0.75)));
    graniteCol.assign(mix(graniteCol, vec3(0.46, 0.34, 0.19), yellowBandMask.mul(0.72)));

    // Makalu: pale Miocene leucogranite veins cutting dark gneiss
    const leucoVeins = smoothstep(0.72, 0.90, noise3(pos3.mul(1.3))).mul(makaluRegion);
    graniteCol.assign(mix(graniteCol, vec3(0.44, 0.43, 0.45), leucoVeins.mul(0.68)));

    // Annapurna South Face upper dark Rock Band (~7,300m)
    const annaBand = float(1.0).sub(smoothstep(0.0, 240.0, abs(elevM.sub(7300.0)))).mul(annapurnaRegion);
    graniteCol.assign(mix(graniteCol, vec3(0.05, 0.055, 0.07), annaBand.mul(0.68)));

    const valleyMoraine = mix(vec3(0.11, 0.125, 0.115), vec3(0.20, 0.19, 0.17), rC);
    const rockCol = mix(valleyMoraine, graniteCol, smoothstep(4100.0, 5200.0, elevM)).mul(microAO);

    // Snow & deep blue glacial serac ice
    const glacialIce = vec3(0.46, 0.72, 0.91);
    const freshSnow = vec3(0.96, 0.98, 1.0);
    const snowCol = mix(
      glacialIce,
      freshSnow,
      clamp(smoothstep(4800.0, 6900.0, elevM).mul(0.55).add(sC.mul(0.20)).add(0.32), 0.0, 1.0)
    );

    const albedo = mix(rockCol, snowCol, snowMask);

    // 18-step Soft Heightfield Ray-Marched Terrain Self-Shadows (dramatic dawn/sunset shadows)
    const sunDir = normalize(skyUniforms.uSunDir);
    const moonDir = normalize(skyUniforms.uMoonDir);
    const phase = skyUniforms.uPhase;
    const sunVis = smoothstep(-0.03, 0.05, sunDir.y);

    const shadow = float(1.0).toVar();
    If(sunVis.greaterThan(0.01), () => {
      const sunXZ = vec2(sunDir.x, sunDir.z);
      const sunHRate = max(sunDir.y, 0.035);
      const sAcc = float(1.0).toVar();

      Loop(18, ({ i }) => {
        const fi = float(i).add(1.0);
        const dist = pow(fi, 1.46).mul(0.36);
        const sampleXZ = xz.add(sunXZ.mul(dist));
        const rayUV = worldToUV(sampleXZ);
        const terrainH = textureLevel(terrainTexture, rayUV, 0).r;
        const rayH = h.add(0.06).add(sunHRate.mul(dist));
        const penumbra = rayH.sub(terrainH).mul(3.4).div(max(dist, 0.35));
        sAcc.assign(min(sAcc, clamp(penumbra, 0.0, 1.0)));
      });

      shadow.assign(mix(float(1.0), sAcc, sunVis));
    });

    const sunNdotL = max(dot(n, sunDir), 0.0);
    const snowWrap = clamp(dot(n, sunDir).add(0.18).div(1.18), 0.0, 1.0);
    const directSun = mix(sunNdotL, snowWrap, snowMask.mul(0.30)).mul(shadow).mul(sunVis);

    const sunColor = mix(
      vec3(1.0, 0.48, 0.20),
      vec3(1.0, 0.96, 0.89),
      smoothstep(0.04, 0.36, sunDir.y)
    );

    const skyShadowTint = mix(
      mix(vec3(0.15, 0.27, 0.46), skyUniforms.uSkyZenith, 0.4),
      skyUniforms.uSkyHorizon,
      0.30
    );
    const skyHemisphere = n.y.mul(0.35).add(0.65);
    const ambientStrength = phase.x.mul(0.56).add(phase.y.mul(0.52)).add(phase.z.mul(0.36)).add(phase.w.mul(0.24));
    const skyBounce = skyShadowTint.mul(skyHemisphere).mul(creviceAO).mul(ambientStrength);

    const bounceDir = normalize(vec3(sunDir.x.negate(), 0.35, sunDir.z.negate()));
    const terrainBounce = vec3(0.45, 0.56, 0.72)
      .mul(max(dot(n, bounceDir), 0.0))
      .mul(sunVis)
      .mul(0.18);

    const moonNdotL = max(dot(n, moonDir), 0.0);
    const moonVis = phase.w.add(phase.z.mul(0.55)).mul(smoothstep(-0.06, 0.18, moonDir.y));
    const moonLight = vec3(0.48, 0.64, 0.96).mul(moonNdotL.mul(0.55).add(0.08)).mul(moonVis);

    const alpenglowMask = smoothstep(5900.0, 8100.0, elevM).mul(phase.y.add(phase.z.mul(0.75))).mul(shadow.mul(0.7).add(0.3));
    const alpenglowDot = max(dot(n, normalize(vec3(sunDir.x, 0.18, sunDir.z))), 0.0);
    const alpenglow = vec3(1.0, 0.42, 0.28).mul(alpenglowDot).mul(alpenglowMask).mul(0.82);

    const halfVec = normalize(sunDir.add(viewDir));
    const spec = pow(max(dot(n, halfVec), 0.0), 72.0).mul(snowMask).mul(shadow).mul(sunVis).mul(0.48);

    const litNatural = albedo
      .mul(sunColor.mul(directSun).mul(1.52).add(skyBounce).add(terrainBounce).add(moonLight))
      .add(alpenglow)
      .add(sunColor.mul(spec))
      .toVar();

    // Seamless sky-matched valley mist & far-horizon blend (zero slab seam)
    const borderX = smoothstep(WORLD_W * 0.48, WORLD_W * 0.34, abs(xz.x));
    const borderZ = smoothstep(WORLD_D * 0.46, WORLD_D * 0.28, abs(xz.y));
    const borderKeep = borderX.mul(borderZ);

    const altClear = exp(h.mul(-0.055));
    const distFog = float(1.0).sub(exp(viewDist.mul(-0.0022).mul(altClear.mul(0.75).add(0.25))));
    const valleyMist = smoothstep(10.5, 0.4, h).mul(float(1.0).sub(exp(viewDist.mul(-0.011)))).mul(0.92);
    const fogFactor = clamp(max(distFog, valleyMist), 0.0, 0.95);
    const horizonMix = clamp(max(fogFactor, float(1.0).sub(borderKeep)), 0.0, 1.0);

    const rayDir = normalize(positionWorld.sub(cameraPosition));
    const rayUp = clamp(rayDir.y, 0.0, 1.0);
    const raySkyBase = mix(skyUniforms.uSkyZenith, skyUniforms.uSkyHorizon, pow(float(1.0).sub(rayUp), 2.8));
    const rayBelow = smoothstep(-0.01, -0.35, rayDir.y);
    const exactSkyAtRay = mix(raySkyBase, skyUniforms.uSkyHorizon.mul(0.78), rayBelow);

    const hazeColor = mix(exactSkyAtRay, skyUniforms.uSkyHorizon, float(0.15).mul(borderKeep));
    const naturalCol = mix(litNatural, hazeColor, horizonMix);

    const luma = dot(litNatural, vec3(0.299, 0.587, 0.114));
    const fresnel = pow(float(1.0).sub(max(dot(n, viewDir), 0.0)), 3.0);

    // Mode 1: Glow
    const glowBase = mix(vec3(0.025, 0.06, 0.13), vec3(0.07, 0.22, 0.38), clamp(luma.mul(1.15), 0.0, 1.0));
    const crestGlow = vec3(0.22, 0.92, 0.88).mul(pow(crest, 1.4)).mul(1.55);
    const summitGlow = vec3(1.0, 0.68, 0.30).mul(smoothstep(7400.0, 8800.0, elevM)).mul(fresnel.mul(1.8).add(0.42));
    const glowContours = contourLine(elevM.div(250.0), float(1.05)).mul(vec3(0.35, 0.85, 0.95)).mul(0.5);
    const glowFull = mix(
      glowBase.add(crestGlow).add(summitGlow).add(glowContours),
      exactSkyAtRay.mul(0.65),
      clamp(max(fogFactor.mul(0.8), float(1.0).sub(borderKeep)), 0.0, 0.95)
    );

    // Mode 2: Contours
    const minorC = contourLine(elevM.div(100.0), float(0.95));
    const majorC = contourLine(elevM.div(500.0), float(1.55));
    const deathZoneDist = abs(elevM.sub(8000.0));
    const deathZoneC = float(1.0).sub(smoothstep(18.0, 48.0, deathZoneDist));
    const contourInk = mix(vec3(0.06, 0.20, 0.30), vec3(0.58, 0.95, 0.88), phase.w.add(phase.z.mul(0.6)));
    const contourBg = mix(naturalCol, naturalCol.mul(0.45).add(vec3(0.03, 0.08, 0.15)), 0.50);
    const contourCol = mix(
      contourBg
        .add(contourInk.mul(minorC.mul(0.40).add(majorC.mul(0.92))))
        .add(vec3(1.0, 0.72, 0.26).mul(deathZoneC.mul(0.9))),
      hazeColor,
      float(1.0).sub(borderKeep)
    );

    // Mode 3: 4x4 Ordered Bayer Dither
    const computeDither = (baseLuma) => {
      const pixelCoord = floor(screenCoordinate.xy.div(max(uDpr.mul(1.4), 1.0)));
      const b = bayer4(pixelCoord);
      const q = clamp(baseLuma.mul(3.4).sub(0.26).add(b), 0.0, 3.99);
      const band = floor(q);

      const c0 = mix(vec3(0.04, 0.08, 0.22), vec3(0.01, 0.02, 0.07), phase.w);
      const c1 = mix(vec3(0.14, 0.32, 0.66), vec3(0.07, 0.16, 0.38), phase.w);
      const c2 = mix(vec3(0.54, 0.76, 0.96), vec3(0.32, 0.56, 0.88), phase.w);
      const c3 = mix(vec3(0.98, 0.99, 0.96), vec3(1.0, 0.78, 0.55), phase.y);

      const d01 = mix(c0, c1, clamp(band, 0.0, 1.0));
      const d012 = mix(d01, c2, clamp(band.sub(1.0), 0.0, 1.0));
      return mix(d012, c3, clamp(band.sub(2.0), 0.0, 1.0));
    };

    const ditherLuma = clamp(luma.mul(1.15).add(snowMask.mul(0.18)).sub(fogFactor.mul(0.18)), 0.0, 1.0);
    const ditherCol = computeDither(ditherLuma);

    // Mode 5: Etching
    const paperColor = mix(vec3(0.95, 0.92, 0.84), vec3(0.14, 0.16, 0.20), phase.w.mul(0.75));
    const inkColor = mix(vec3(0.12, 0.11, 0.10), vec3(0.86, 0.89, 0.94), phase.w.mul(0.75));
    const diag1 = screenCoordinate.x.mul(0.75).add(screenCoordinate.y.mul(0.66));
    const diag2 = screenCoordinate.x.mul(-0.66).add(screenCoordinate.y.mul(0.75));
    const darkAmt = clamp(float(1.0).sub(luma.mul(1.08)), 0.0, 1.0);
    const h1 = hatchLine(diag1, float(0.22), smoothstep(0.18, 0.72, darkAmt).mul(0.72));
    const h2 = hatchLine(diag2, float(0.22), smoothstep(0.45, 0.92, darkAmt).mul(0.68));
    const ridgeInk = contourLine(elevM.div(350.0), float(0.85)).mul(0.5);
    const inkMask = clamp(max(h1, h2).add(ridgeInk), 0.0, 1.0);
    const etchingBase = mix(paperColor, inkColor, inkMask);
    const etchingCol = mix(etchingBase, paperColor, float(1.0).sub(borderKeep).mul(0.92));

    const outCol = vec3(naturalCol).toVar();
    const s = clamp(uStrength, 0.0, 1.0);

    If(uMode.equal(1), () => {
      outCol.assign(mix(naturalCol, glowFull, s));
    }).ElseIf(uMode.equal(2), () => {
      outCol.assign(mix(naturalCol, contourCol, s));
    }).ElseIf(uMode.equal(3), () => {
      outCol.assign(mix(naturalCol, ditherCol, s));
    }).ElseIf(uMode.equal(4), () => {
      const mixedGlow = mix(naturalCol, glowFull, s);
      outCol.assign(mix(mixedGlow, ditherCol, clamp(uDither, 0.0, 1.0)));
    }).ElseIf(uMode.equal(5), () => {
      outCol.assign(mix(naturalCol, etchingCol, s));
    });

    return outCol;
  })();

  function setTreatment({ preset, strength, ditherOverlay }) {
    uMode.value = preset.mode;
    uStrength.value = strength / 100;
    uDither.value = ditherOverlay / 100;
  }

  function setDpr(dpr) {
    uDpr.value = dpr;
  }

  return {
    material,
    setTreatment,
    setDpr
  };
}
