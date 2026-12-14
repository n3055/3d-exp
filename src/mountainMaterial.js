import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  Break,
  Loop,
  select,
  uniform,
  texture,
  textureLevel,
  float,
  vec2,
  vec3,
  vec4,
  positionLocal,
  positionWorld,
  modelPosition,
  attribute,
  cameraPosition,
  screenCoordinate,
  fwidth,
  floor,
  fract,
  mod,
  abs,
  sin,
  cos,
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
import { computeSkyScattering, applyDistantSkyline } from './sky.js';

export const EFFECT_PRESETS = [
  { id: 'natural', label: 'Natural', mode: 0, strength: 0, dither: 0 },
  { id: 'glow', label: 'Glow', mode: 1, strength: 85, dither: 0 },
  { id: 'contours', label: 'Contours', mode: 2, strength: 80, dither: 0 },
  { id: 'dither', label: 'Dither', mode: 3, strength: 100, dither: 0 },
  { id: 'mix', label: 'Mix', mode: 4, strength: 85, dither: 50 },
  { id: 'etching', label: 'Etching', mode: 5, strength: 92, dither: 0 }
];

export function createMountainMaterial(terrainTexture, skyUniforms, texW = TEX_W, texH = TEX_H) {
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

  const noise2 = Fn(([p]) => {
    const i = floor(p);
    const f = fract(p);
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0));
    const d0 = dot(i, vec2(127.1, 311.7));
    const s = fract(sin(vec4(d0, d0.add(127.1), d0.add(311.7), d0.add(438.8))).mul(43758.5453123));
    return mix(mix(s.x, s.y, u.x), mix(s.z, s.w, u.x), u.y);
  });

  const noise2Grad = Fn(([p]) => {
    const i = floor(p);
    const f = fract(p);
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0));
    const du = f.mul(f).mul(30.0).mul(f.mul(f.sub(2.0)).add(1.0));

    const d0 = dot(i, vec2(127.1, 311.7));
    const s = fract(sin(vec4(d0, d0.add(127.1), d0.add(311.7), d0.add(438.8))).mul(43758.5453123));

    const k0 = s.x;
    const k1 = s.y.sub(s.x);
    const k2 = s.z.sub(s.x);
    const k3 = s.x.sub(s.y).sub(s.z).add(s.w);

    const val = k0.add(k1.mul(u.x)).add(k2.mul(u.y)).add(k3.mul(u.x).mul(u.y));
    const gx = du.x.mul(k1.add(k3.mul(u.y)));
    const gz = du.y.mul(k2.add(k3.mul(u.x)));

    return vec3(val, gx, gz);
  });

  // Vectorized 3D quintic value noise with analytical derivatives: vec4(val, d/dx, d/dy, d/dz)
  const noise3Grad = Fn(([p]) => {
    const i = floor(p);
    const f = fract(p);
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0));
    const du = f.mul(f).mul(30.0).mul(f.mul(f.sub(2.0)).add(1.0));

    const d0 = dot(i, vec3(127.1, 311.7, 74.7));
    const sA = fract(sin(vec4(d0, d0.add(127.1), d0.add(311.7), d0.add(438.8))).mul(43758.5453123));
    const sB = fract(sin(vec4(d0.add(74.7), d0.add(201.8), d0.add(386.4), d0.add(513.5))).mul(43758.5453123));

    const n000 = sA.x;
    const n100 = sA.y;
    const n010 = sA.z;
    const n110 = sA.w;
    const n001 = sB.x;
    const n101 = sB.y;
    const n011 = sB.z;
    const n111 = sB.w;

    const k0 = n000;
    const k1 = n100.sub(n000);
    const k2 = n010.sub(n000);
    const k3 = n001.sub(n000);
    const k4 = n000.sub(n100).sub(n010).add(n110);
    const k5 = n000.sub(n010).sub(n001).add(n011);
    const k6 = n000.sub(n100).sub(n001).add(n101);
    const k7 = n000.negate().add(n100).add(n010).sub(n110).add(n001).sub(n101).sub(n011).add(n111);

    const ux = u.x;
    const uy = u.y;
    const uz = u.z;

    const val = k0
      .add(k1.mul(ux))
      .add(k2.mul(uy))
      .add(k3.mul(uz))
      .add(k4.mul(ux).mul(uy))
      .add(k5.mul(uy).mul(uz))
      .add(k6.mul(uz).mul(ux))
      .add(k7.mul(ux).mul(uy).mul(uz));

    const gx = du.x.mul(k1.add(k4.mul(uy)).add(k6.mul(uz)).add(k7.mul(uy).mul(uz)));
    const gy = du.y.mul(k2.add(k5.mul(uz)).add(k4.mul(ux)).add(k7.mul(uz).mul(ux)));
    const gz = du.z.mul(k3.add(k6.mul(ux)).add(k5.mul(uy)).add(k7.mul(ux).mul(uy)));

    return vec4(val, gx, gy, gz);
  });

  /**
   * 6-octave distance-adaptive 3D rock & strata detail with single-pass analytical
   * surface gradients and true distance early-out (3x fewer noise evaluations + skips distant octaves).
   */
  const rockDetail3DGrad = Fn(([posIn, dHx, dHz, viewDist]) => {
    const p = vec3(posIn.x.mul(0.95), posIn.y.mul(0.95 * 1.12), posIn.z.mul(0.95)).toVar();
    const dpx = vec3(0.95, dHx.mul(0.95 * 1.12), 0.0).toVar();
    const dpz = vec3(0.0, dHz.mul(0.95 * 1.12), 0.95).toVar();

    const sum = float(0.0).toVar();
    const gradX = float(0.0).toVar();
    const gradZ = float(0.0).toVar();
    const amp = float(0.44).toVar();
    const cutoff = float(420.0).toVar();

    Loop(6, () => {
      If(viewDist.greaterThanEqual(cutoff), () => {
        Break();
      });

      const ng = noise3Grad(p);
      const n = ng.x;
      const nSigned = n.mul(2.0).sub(1.0);
      const ridge = float(1.0).sub(abs(nSigned));
      const blended = mix(n, ridge, 0.65);

      const lodWeight = smoothstep(cutoff, cutoff.mul(0.18), viewDist);
      const wAmp = amp.mul(lodWeight);
      sum.addAssign(blended.mul(wAmp));

      const sgn = select(nSigned.lessThan(0.0), float(-1.0), float(1.0));
      const dBlended = float(0.35).sub(sgn.mul(1.30));
      const gP = ng.yzw.mul(dBlended.mul(wAmp));
      gradX.addAssign(dot(gP, dpx));
      gradZ.addAssign(dot(gP, dpz));

      const nx = p.x.mul(1.62).sub(p.z.mul(1.16)).add(p.y.mul(0.38));
      const ny = p.y.mul(1.74).sub(p.x.mul(0.42)).add(p.z.mul(0.32));
      const nz = p.x.mul(1.14).add(p.z.mul(1.58)).sub(p.y.mul(0.44));
      p.assign(vec3(nx, ny, nz).add(vec3(11.3, 5.7, 19.1)));

      const dxx = dpx.x.mul(1.62).sub(dpx.z.mul(1.16)).add(dpx.y.mul(0.38));
      const dxy = dpx.y.mul(1.74).sub(dpx.x.mul(0.42)).add(dpx.z.mul(0.32));
      const dxz = dpx.x.mul(1.14).add(dpx.z.mul(1.58)).sub(dpx.y.mul(0.44));
      dpx.assign(vec3(dxx, dxy, dxz));

      const dzx = dpz.x.mul(1.62).sub(dpz.z.mul(1.16)).add(dpz.y.mul(0.38));
      const dzy = dpz.y.mul(1.74).sub(dpz.x.mul(0.42)).add(dpz.z.mul(0.32));
      const dzz = dpz.x.mul(1.14).add(dpz.z.mul(1.58)).sub(dpz.y.mul(0.44));
      dpz.assign(vec3(dzx, dzy, dzz));

      amp.mulAssign(0.54);
      cutoff.mulAssign(0.50);
    });

    // Sub-meter granite crag & mineral micro-relief at close zoom
    If(viewDist.lessThan(55.0), () => {
      const wMicro = smoothstep(55.0, 6.0, viewDist).mul(0.11);
      const gm = noise3Grad(posIn.mul(16.0));
      sum.addAssign(gm.x.sub(0.5).mul(wMicro));
      const mScale = float(16.0).mul(wMicro);
      gradX.addAssign(gm.y.add(gm.z.mul(dHx)).mul(mScale));
      gradZ.addAssign(gm.w.add(gm.z.mul(dHz)).mul(mScale));
    });

    return vec3(sum, gradX, gradZ);
  });

  /**
   * Single-pass analytical sastrugi, ice flutes & crisp snow grain for snowfields.
   */
  const snowDetailHRGrad = Fn(([pos3, viewDist]) => {
    const xz = pos3.xz;
    const wg = noise2Grad(xz.mul(0.55));
    const warp = wg.x.mul(2.4);
    const dWarpX = wg.y.mul(0.55 * 2.4);
    const dWarpZ = wg.z.mul(0.55 * 2.4);

    const phaseArg = xz.x.mul(1.95).add(xz.y.mul(0.75)).add(warp);
    const wave = sin(phaseArg).mul(0.5).add(0.5);
    const cosPhase = cos(phaseArg).mul(0.5);

    const val = wave.mul(0.36).toVar();
    const gx = cosPhase.mul(float(1.95).add(dWarpX)).mul(0.36).toVar();
    const gz = cosPhase.mul(float(0.75).add(dWarpZ)).mul(0.36).toVar();

    // Crisp wind-packed snow & vertical serac flutes
    If(viewDist.lessThan(135.0), () => {
      const w1 = smoothstep(135.0, 18.0, viewDist).mul(0.38);
      const f1 = noise3Grad(pos3.mul(4.5));
      val.addAssign(f1.x.mul(w1));
      gx.addAssign(f1.y.mul(4.5).mul(w1));
      gz.addAssign(f1.w.mul(4.5).mul(w1));

      If(viewDist.lessThan(52.0), () => {
        const w2 = smoothstep(52.0, 6.0, viewDist).mul(0.26);
        const f2 = noise3Grad(pos3.mul(16.0));
        val.addAssign(f2.x.mul(w2));
        gx.addAssign(f2.y.mul(16.0).mul(w2));
        gz.addAssign(f2.w.mul(16.0).mul(w2));
      });
    });

    return vec3(val, gx, gz);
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
    const worldXZ = positionLocal.xz.add(modelPosition.xz);
    const uvPos = worldToUV(worldXZ);
    const h = textureLevel(terrainTexture, uvPos, 0).r;
    const n1 = noise2(worldXZ.mul(1.25)).sub(0.5);
    const n2 = float(1.0).sub(abs(noise2(worldXZ.mul(3.2)).mul(2.0).sub(1.0))).sub(0.5);
    const micro = n1.mul(0.24).add(n2.mul(0.11)).mul(smoothstep(4.0, 24.0, h));
    const skirtDrop = attribute('aSkirt', 'float').mul(1.4);
    return vec3(positionLocal.x, max(0.0, h.add(micro)).sub(skirtDrop), positionLocal.z);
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

    // Smooth macro normal from terrain heightfield texture (must remain in uniform control flow)
    const du = float(1.0 / texW);
    const dv = float(1.0 / texH);
    const stepX = float(WORLD_W / texW);
    const stepZ = float(WORLD_D / texH);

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

    // Seamless sky-matched valley mist & far-horizon blend
    const borderX = smoothstep(WORLD_W * 0.48, WORLD_W * 0.34, abs(xz.x));
    const borderZ = smoothstep(WORLD_D * 0.46, WORLD_D * 0.28, abs(xz.y));
    const borderKeep = borderX.mul(borderZ);

    const altClear = exp(h.mul(-0.055));
    const distFog = float(1.0).sub(exp(viewDist.mul(-0.0022).mul(altClear.mul(0.75).add(0.25))));
    const valleyMist = smoothstep(10.5, 0.4, h).mul(float(1.0).sub(exp(viewDist.mul(-0.011)))).mul(0.92);
    const fogFactor = clamp(max(distFog, valleyMist), 0.0, 0.95);
    const horizonMix = clamp(max(fogFactor, float(1.0).sub(borderKeep)), 0.0, 1.0);

    const rayDir = normalize(positionWorld.sub(cameraPosition));
    const exactSkyAtRay = computeSkyScattering(
      rayDir,
      skyUniforms.uSunDir,
      skyUniforms.uPhase,
      skyUniforms.uSkyZenith,
      skyUniforms.uSkyHorizon
    ).toVar();

    // Seamless 360° distant skyline across the far terrain border
    If(horizonMix.greaterThan(0.02), () => {
      exactSkyAtRay.assign(
        mix(
          exactSkyAtRay,
          applyDistantSkyline(
            rayDir,
            exactSkyAtRay,
            skyUniforms.uSunDir,
            skyUniforms.uPhase,
            skyUniforms.uSkyZenith,
            skyUniforms.uSkyHorizon
          ),
          smoothstep(0.35, 0.98, float(1.0).sub(borderKeep))
        )
      );
    });

    const hazeColor = mix(exactSkyAtRay, skyUniforms.uSkyHorizon, float(0.12).mul(borderKeep));

    // 3D rock & strata detail (single-pass analytical gradient, active out to 420 units)
    const pos3 = vec3(xz.x, h, xz.y);
    const rRes = vec3(0.38, 0.0, 0.0).toVar();
    If(borderKeep.greaterThan(0.005), () => {
      rRes.assign(rockDetail3DGrad(pos3, dHx, dHz, viewDist));
    });
    const rC = rRes.x;

    // Sedimentary/metamorphic strata bedding ledges + close-up analytical normal perturbation
    const strataFade = smoothstep(155.0, 22.0, viewDist);
    const strataPhase = pos3.y.mul(4.4).add(pos3.x.mul(0.24)).sub(pos3.z.mul(0.20)).add(rC.mul(5.2));
    const strataWave = sin(strataPhase);
    const strataD = cos(strataPhase).mul(strataFade).mul(0.14);
    const rGx = rRes.y.add(strataD.mul(float(4.4).mul(dHx).add(0.24).add(rRes.y.mul(5.2))));
    const rGz = rRes.z.add(strataD.mul(float(4.4).mul(dHz).sub(0.20).add(rRes.z.mul(5.2))));

    const detailElev = h.add(rC.sub(0.38).mul(0.55));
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

    // Crisp Himalayan snowline: clings on slopes up to ~52° & in gullies, sheds on sheer rock
    const snowLine = smoothstep(4250.0, 5450.0, elevM);
    const slopeKeepSnow = float(1.0).sub(smoothstep(0.28, 0.68, macroSlope));
    const snowScore = snowLine
      .mul(slopeKeepSnow.add(gully.mul(0.50)).add(snowBias.mul(0.26)).add(leewardSnow))
      .sub(crest.mul(0.18))
      .sub(jetScour)
      .add(rC.sub(0.38).mul(0.32));
    const snowMask = smoothstep(0.41, 0.49, snowScore);

    // Snow detail evaluated ONLY on snow-covered pixels within detail range
    const sRes = vec3(0.5, 0.0, 0.0).toVar();
    If(borderKeep.greaterThan(0.005).and(snowMask.greaterThan(0.005)).and(viewDist.lessThan(180.0)), () => {
      sRes.assign(snowDetailHRGrad(pos3, viewDist));
    });
    const sC = sRes.x;

    // Chiseled granite micro-normals on rock; crisp sastrugi/flutes on snow
    const rockAmp = smoothstep(0.4, 5.0, h).mul(1.02);
    const snowAmp = float(0.26);
    const ndx = mix(rGx.mul(rockAmp), sRes.y.mul(snowAmp), snowMask);
    const ndz = mix(rGz.mul(rockAmp), sRes.z.mul(snowAmp), snowMask);
    const n = normalize(vec3(dHx.add(ndx).negate(), 1.0, dHz.add(ndz).negate()));

    const phase = skyUniforms.uPhase;
    const litNatural = vec3(hazeColor).toVar();

    If(borderKeep.greaterThan(0.005), () => {
      const rockFractureShadow = smoothstep(0.08, 0.54, rC).mul(
        float(1.0).sub(smoothstep(0.4, 0.95, strataWave).mul(0.14).mul(strataFade))
      );
      const microAO = mix(float(0.52).add(rockFractureShadow.mul(0.48)), float(1.0), snowMask).mul(creviceAO);

      // Geological rock colors per massif
      const baseDark = mix(vec3(0.055, 0.065, 0.085), vec3(0.038, 0.044, 0.058), max(k2Region, makaluRegion));
      const baseLight = mix(vec3(0.23, 0.23, 0.26), vec3(0.34, 0.32, 0.30), dhaulagiriRegion);
      const graniteCol = mix(baseDark, baseLight, clamp(rC.mul(1.42), 0.0, 1.0)).toVar();

      // Everest & Lhotse: Black Band (~7,850m) + ochre Yellow Band (~8,250m)
      const yellowBandMask = float(1.0).sub(smoothstep(0.0, 210.0, abs(elevM.sub(8240.0)))).mul(everestRegion);
      const blackBandMask = float(1.0).sub(smoothstep(0.0, 170.0, abs(elevM.sub(7850.0)))).mul(everestRegion);
      graniteCol.assign(mix(graniteCol, vec3(0.04, 0.045, 0.055), blackBandMask.mul(0.75)));
      graniteCol.assign(mix(graniteCol, vec3(0.46, 0.34, 0.19), yellowBandMask.mul(0.72)));

      // Makalu: pale Miocene leucogranite veins cutting dark gneiss (only near Makalu)
      If(makaluRegion.greaterThan(0.005).and(viewDist.lessThan(140.0)), () => {
        const leucoVeins = smoothstep(0.72, 0.90, noise3Grad(pos3.mul(1.3)).x).mul(makaluRegion);
        graniteCol.assign(mix(graniteCol, vec3(0.44, 0.43, 0.45), leucoVeins.mul(0.68)));
      });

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

      // 16-step quadratic Soft Heightfield Ray-Marched Terrain Self-Shadows with early-out
      const sunDir = normalize(skyUniforms.uSunDir);
      const moonDir = normalize(skyUniforms.uMoonDir);
      const sunVis = smoothstep(-0.03, 0.05, sunDir.y);

      const shadow = float(1.0).toVar();
      If(sunVis.greaterThan(0.01), () => {
        const sunXZ = vec2(sunDir.x, sunDir.z);
        const sunHRate = max(sunDir.y, 0.035);
        const sAcc = float(1.0).toVar();

        Loop(16, ({ i }) => {
          const fi = float(i).add(1.0);
          const dist = fi.mul(0.24).add(fi.mul(fi).mul(0.082));
          const sampleXZ = xz.add(sunXZ.mul(dist));
          const rayUV = worldToUV(sampleXZ);
          const terrainH = textureLevel(terrainTexture, rayUV, 0).r;
          const rayH = h.add(0.06).add(sunHRate.mul(dist));
          const penumbra = rayH.sub(terrainH).mul(3.4).div(max(dist, 0.35));
          sAcc.assign(min(sAcc, clamp(penumbra, 0.0, 1.0)));
          If(sAcc.lessThanEqual(0.005), () => {
            Break();
          });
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

      litNatural.assign(
        albedo
          .mul(sunColor.mul(directSun).mul(1.52).add(skyBounce).add(terrainBounce).add(moonLight))
          .add(alpenglow)
          .add(sunColor.mul(spec))
      );
    });

    const naturalCol = mix(litNatural, hazeColor, horizonMix);
    const outCol = vec3(naturalCol).toVar();
    const s = clamp(uStrength, 0.0, 1.0);

    // Helper closures invoked ONLY inside matching uniform mode branches
    const computeLuma = () => dot(litNatural, vec3(0.299, 0.587, 0.114));

    const buildGlowCol = () => {
      const luma = computeLuma();
      const fresnel = pow(float(1.0).sub(max(dot(n, viewDir), 0.0)), 3.0);
      const glowBase = mix(vec3(0.025, 0.06, 0.13), vec3(0.07, 0.22, 0.38), clamp(luma.mul(1.15), 0.0, 1.0));
      const crestGlow = vec3(0.22, 0.92, 0.88).mul(pow(crest, 1.4)).mul(1.55);
      const summitGlow = vec3(1.0, 0.68, 0.30).mul(smoothstep(7400.0, 8800.0, elevM)).mul(fresnel.mul(1.8).add(0.42));
      const glowContours = contourLine(elevM.div(250.0), float(1.05)).mul(vec3(0.35, 0.85, 0.95)).mul(0.5);
      return mix(
        glowBase.add(crestGlow).add(summitGlow).add(glowContours),
        exactSkyAtRay.mul(0.65),
        clamp(max(fogFactor.mul(0.8), float(1.0).sub(borderKeep)), 0.0, 0.95)
      );
    };

    const buildDitherCol = () => {
      const luma = computeLuma();
      const ditherLuma = clamp(luma.mul(1.15).add(snowMask.mul(0.18)).sub(fogFactor.mul(0.18)), 0.0, 1.0);
      const pixelCoord = floor(screenCoordinate.xy.div(max(uDpr.mul(1.4), 1.0)));
      const b = bayer4(pixelCoord);
      const q = clamp(ditherLuma.mul(3.4).sub(0.26).add(b), 0.0, 3.99);
      const band = floor(q);

      const c0 = mix(vec3(0.04, 0.08, 0.22), vec3(0.01, 0.02, 0.07), phase.w);
      const c1 = mix(vec3(0.14, 0.32, 0.66), vec3(0.07, 0.16, 0.38), phase.w);
      const c2 = mix(vec3(0.54, 0.76, 0.96), vec3(0.32, 0.56, 0.88), phase.w);
      const c3 = mix(vec3(0.98, 0.99, 0.96), vec3(1.0, 0.78, 0.55), phase.y);

      const d01 = mix(c0, c1, clamp(band, 0.0, 1.0));
      const d012 = mix(d01, c2, clamp(band.sub(1.0), 0.0, 1.0));
      return mix(d012, c3, clamp(band.sub(2.0), 0.0, 1.0));
    };

    If(uMode.equal(1), () => {
      outCol.assign(mix(naturalCol, buildGlowCol(), s));
    }).ElseIf(uMode.equal(2), () => {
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
      outCol.assign(mix(naturalCol, contourCol, s));
    }).ElseIf(uMode.equal(3), () => {
      outCol.assign(mix(naturalCol, buildDitherCol(), s));
    }).ElseIf(uMode.equal(4), () => {
      const mixedGlow = mix(naturalCol, buildGlowCol(), s);
      outCol.assign(mix(mixedGlow, buildDitherCol(), clamp(uDither, 0.0, 1.0)));
    }).ElseIf(uMode.equal(5), () => {
      const luma = computeLuma();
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
