import * as THREE from 'three/webgpu';
import {
  Fn,
  Loop,
  select,
  attributeArray,
  textureStore,
  textureLevel,
  uv,
  instanceIndex,
  float,
  vec2,
  vec3,
  vec4,
  uvec2,
  floor,
  fract,
  sin,
  dot,
  mix,
  clamp,
  smoothstep,
  sqrt,
  pow,
  exp,
  abs,
  min,
  max,
  length
} from 'three/tsl';
import {
  PEAKS,
  GLACIAL_TROUGHS,
  WORLD_W,
  WORLD_D,
  BASE_ELEVATION_M,
  METERS_PER_UNIT
} from './peaks.js';

export const TEX_W = 3072;
export const TEX_H = 2048;

/**
 * Quintic C2 value noise with analytical derivatives: vec3(val, dval/dx, dval/dz).
 */
const hash2TSL = Fn(([p]) => {
  return fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123));
});

const noise2GradTSL = Fn(([p]) => {
  const i = floor(p);
  const f = fract(p);
  const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0));
  const du = f.mul(f).mul(30.0).mul(f.mul(f.sub(2.0)).add(1.0));

  const a = hash2TSL(i);
  const b = hash2TSL(i.add(vec2(1.0, 0.0)));
  const c = hash2TSL(i.add(vec2(0.0, 1.0)));
  const d = hash2TSL(i.add(vec2(1.0, 1.0)));

  const k0 = a;
  const k1 = b.sub(a);
  const k2 = c.sub(a);
  const k3 = a.sub(b).sub(c).add(d);

  const val = k0.add(k1.mul(u.x)).add(k2.mul(u.y)).add(k3.mul(u.x).mul(u.y));
  const gx = du.x.mul(k1.add(k3.mul(u.y)));
  const gz = du.y.mul(k2.add(k3.mul(u.x)));

  return vec3(val, gx, gz);
});

const erodedRidgedFbmTSL = Fn(([pIn]) => {
  const p = vec2(pIn).toVar();
  const sum = float(0.0).toVar();
  const amp = float(0.54).toVar();
  const gradAcc = vec2(0.0, 0.0).toVar();

  Loop(5, () => {
    const ng = noise2GradTSL(p);
    const nSigned = ng.x.mul(2.0).sub(1.0);
    const sgn = select(nSigned.lessThan(0.0), float(-1.0), float(1.0));
    const ridge = float(1.0).sub(abs(nSigned));
    const sharp = ridge.mul(ridge);

    const rGrad = ng.yz.mul(ridge.mul(-4.0).mul(sgn));
    gradAcc.addAssign(rGrad.mul(amp));

    const erosionDamp = float(1.0).div(float(1.0).add(dot(gradAcc, gradAcc).mul(0.85)));
    sum.addAssign(sharp.mul(amp).mul(erosionDamp));

    const nx = p.x.mul(1.62).sub(p.y.mul(1.24));
    const ny = p.x.mul(1.24).add(p.y.mul(1.62));
    p.assign(vec2(nx, ny).add(vec2(13.7, 29.3)));
    amp.mulAssign(0.5);
  });

  return sum;
});

function hash2JS(x, y) {
  const d = x * 127.1 + y * 311.7;
  const s = Math.sin(d) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2GradJS(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;

  const ux = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0);
  const uy = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0);
  const dux = 30.0 * fx * fx * (fx * (fx - 2.0) + 1.0);
  const duy = 30.0 * fy * fy * (fy * (fy - 2.0) + 1.0);

  const a = hash2JS(ix, iy);
  const b = hash2JS(ix + 1, iy);
  const c = hash2JS(ix, iy + 1);
  const d = hash2JS(ix + 1, iy + 1);

  const k0 = a;
  const k1 = b - a;
  const k2 = c - a;
  const k3 = a - b - c + d;

  const val = k0 + k1 * ux + k2 * uy + k3 * ux * uy;
  const gx = dux * (k1 + k3 * uy);
  const gz = duy * (k2 + k3 * ux);
  return [val, gx, gz];
}

function erodedRidgedFbmJS(pxIn, pyIn) {
  let px = pxIn;
  let py = pyIn;
  let sum = 0.0;
  let amp = 0.54;
  let gax = 0.0;
  let gaz = 0.0;

  for (let i = 0; i < 5; i++) {
    const [n, gx, gz] = noise2GradJS(px, py);
    const nSigned = n * 2.0 - 1.0;
    const sgn = nSigned < 0.0 ? -1.0 : 1.0;
    const ridge = 1.0 - Math.abs(nSigned);
    const sharp = ridge * ridge;

    const scaleG = -4.0 * ridge * sgn * amp;
    gax += gx * scaleG;
    gaz += gz * scaleG;

    const erosionDamp = 1.0 / (1.0 + (gax * gax + gaz * gaz) * 0.85);
    sum += sharp * amp * erosionDamp;

    const nx = px * 1.62 - py * 1.24 + 13.7;
    const ny = px * 1.24 + py * 1.62 + 29.3;
    px = nx;
    py = ny;
    amp *= 0.5;
  }
  return sum;
}

function smoothstepJS(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function smaxJS(a, b, k) {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return a + (b - a) * h + k * h * (1 - h);
}

/**
 * Precompute segment invariants and influence bounding boxes for fast CPU evaluation.
 */
function ensurePreparedSegments(segments) {
  if (segments._prepared) return segments;
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const abx = s.x1 - s.x0;
    const abz = s.z1 - s.z0;
    const abLen = Math.max(Math.hypot(abx, abz), 0.001);
    const maxFlank = Math.max(s.flankL, s.flankR);
    const pad = maxFlank * 5.8;
    s._abx = abx;
    s._abz = abz;
    s._abLen = abLen;
    s._ux = abx / abLen;
    s._uz = abz / abLen;
    s._endFlank = 0.58 * (s.flankL + s.flankR);
    s._minX = Math.min(s.x0, s.x1) - pad;
    s._maxX = Math.max(s.x0, s.x1) + pad;
    s._minZ = Math.min(s.z0, s.z1) - pad;
    s._maxZ = Math.max(s.z0, s.z1) + pad;
  }
  segments._prepared = true;
  return segments;
}

/**
 * Deterministic CPU evaluation matching the GPU compute shader.
 */
export function evaluateTerrainCPU(wx, wz, segments) {
  ensurePreparedSegments(segments);
  let baseH = 0.0;
  let crestAcc = 0.0;

  const [w1x] = noise2GradJS(wx * 0.030 + 4.1, wz * 0.030 - 2.7);
  const [w2x] = noise2GradJS(wx * 0.082 - 1.7, wz * 0.082 + 5.3);
  const [w1z] = noise2GradJS(wx * 0.030 - 9.3, wz * 0.030 + 6.4);
  const [w2z] = noise2GradJS(wx * 0.082 + 8.1, wz * 0.082 - 3.9);
  const px = wx + (w1x - 0.5) * 6.8 + (w2x - 0.5) * 2.4;
  const pz = wz + (w1z - 0.5) * 6.8 + (w2z - 0.5) * 2.4;

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (px < s._minX || px > s._maxX || pz < s._minZ || pz > s._maxZ) continue;

    const abLen = s._abLen;
    const ux = s._ux;
    const uz = s._uz;

    const rx = px - s.x0;
    const rz = pz - s.z0;
    const along = rx * ux + rz * uz;
    const t = along <= 0 ? 0 : along >= abLen ? 1 : along / abLen;
    const perp = -rx * uz + rz * ux;
    const beyond = Math.abs(along - t * abLen);

    const flank = perp < 0 ? s.flankL : s.flankR;
    const dnPerp = perp / flank;
    const dnBeyond = beyond / s._endFlank;
    const dSq = dnPerp * dnPerp + dnBeyond * dnBeyond + 0.006;
    if (dSq > 36.0) continue;
    const d = Math.sqrt(dSq);

    const ridgeBaseH = s.h0 + (s.h1 - s.h0) * t;
    const atten = Math.exp(-0.96 * Math.pow(d, 0.89)) / (1.0 + 0.22 * d * d);
    const hSeg = ridgeBaseH * atten;

    baseH = smaxJS(baseH, hSeg, 0.92);

    const alongMask = beyond < 1.5 ? 1.0 : Math.exp(-Math.pow((beyond - 1.5) / (flank * 0.65), 2));
    const c = Math.exp(-Math.pow(Math.abs(perp) / (flank * 0.26), 1.35)) * alongMask * Math.min(1.0, hSeg / 20.0);
    if (c > crestAcc) crestAcc = c;
  }

  // Carve real-world glacial basins & gorges
  let troughCarve = 0.0;
  for (let i = 0; i < GLACIAL_TROUGHS.length; i++) {
    const g = GLACIAL_TROUGHS[i];
    const abx = g.x1 - g.x0;
    const abz = g.z1 - g.z0;
    const abLen = Math.max(Math.hypot(abx, abz), 0.001);
    const ux = abx / abLen;
    const uz = abz / abLen;
    const rx = wx - g.x0;
    const rz = wz - g.z0;
    const t = Math.max(0, Math.min(1, (rx * ux + rz * uz) / abLen));
    const cx = g.x0 + abx * t;
    const cz = g.z0 + abz * t;
    const dist = Math.hypot(wx - cx, wz - cz);
    troughCarve += g.depth * Math.exp(-(dist * dist) / (g.width * g.width));
  }

  // Surrounding Himalayan foothills + eroded multi-octave couloirs
  const rMacro = erodedRidgedFbmJS(wx * 0.036 + 5.2, wz * 0.036 - 4.8);
  const rCouloir = erodedRidgedFbmJS(wx * 0.092 + 11.4, wz * 0.092 - 7.8);
  const rCrag = erodedRidgedFbmJS(wx * 0.24 - 3.2, wz * 0.24 + 19.1);

  const rangeBelt = smoothstepJS(124.0, 28.0, Math.abs(wz)) * smoothstepJS(204.0, 130.0, Math.abs(wx));
  const foothills = rMacro * 7.6 * rangeBelt;

  const slopeMask = smoothstepJS(1.8, 14.0, baseH);
  const couloirCarve = (rCouloir - 0.46) * 4.9 * slopeMask + (rCrag - 0.44) * 2.0 * smoothstepJS(4.0, 20.0, baseH);

  const edgeX = smoothstepJS(WORLD_W * 0.5, WORLD_W * 0.40, Math.abs(wx));
  const edgeZ = smoothstepJS(WORLD_D * 0.5, WORLD_D * 0.38, Math.abs(wz));
  const edgeMask = edgeX * edgeZ;

  const rawH = smaxJS(baseH, foothills, 1.8) + couloirCarve - troughCarve;
  const finalH = Math.max(0.0, rawH * edgeMask);
  const gully = Math.max(0, Math.min(1, 0.52 - couloirCarve * 0.24 + troughCarve * 0.08));
  const snowBias = Math.max(0, Math.min(1, smoothstepJS(8.5, 24.0, finalH) * 0.78 + gully * 0.36 - crestAcc * 0.22));

  return {
    height: finalH,
    crest: Math.max(0, Math.min(1, crestAcc + rCrag * 0.18 * slopeMask)),
    gully,
    snowBias
  };
}

/**
 * Calibrate exact summit coordinates & ground positions for all 14 Eight-Thousanders.
 */
export function computePeakWorldPositions(segments) {
  return PEAKS.map((peak) => {
    let bestX = peak.x;
    let bestZ = peak.z;
    let bestH = -Infinity;

    for (let dz = -5.5; dz <= 5.5; dz += 0.25) {
      for (let dx = -5.5; dx <= 5.5; dx += 0.25) {
        const res = evaluateTerrainCPU(peak.x + dx, peak.z + dz, segments);
        if (res.height > bestH) {
          bestH = res.height;
          bestX = peak.x + dx;
          bestZ = peak.z + dz;
        }
      }
    }

    return {
      ...peak,
      worldX: bestX,
      worldY: bestH,
      worldZ: bestZ,
      computedElevationM: Math.round(BASE_ELEVATION_M + bestH * METERS_PER_UNIT)
    };
  });
}

/**
 * Shared TSL heightfield evaluation used by both WebGPU compute and WebGL2 GPU render-to-texture.
 */
function buildTerrainSampleNode(wx, wz, segCount, fetchSegPair, troughCount, fetchTroughPair) {
  const w1x = noise2GradTSL(vec2(wx.mul(0.030).add(4.1), wz.mul(0.030).sub(2.7))).x;
  const w2x = noise2GradTSL(vec2(wx.mul(0.082).sub(1.7), wz.mul(0.082).add(5.3))).x;
  const w1z = noise2GradTSL(vec2(wx.mul(0.030).sub(9.3), wz.mul(0.030).add(6.4))).x;
  const w2z = noise2GradTSL(vec2(wx.mul(0.082).add(8.1), wz.mul(0.082).sub(3.9))).x;

  const p = vec2(
    wx.add(w1x.sub(0.5).mul(6.8)).add(w2x.sub(0.5).mul(2.4)),
    wz.add(w1z.sub(0.5).mul(6.8)).add(w2z.sub(0.5).mul(2.4))
  );

  const baseH = float(0.0).toVar();
  const crestAcc = float(0.0).toVar();

  Loop(segCount, ({ i }) => {
    const [s0, s1] = fetchSegPair(i);

    const a = s0.xy;
    const h0 = s0.z;
    const flankL = s0.w;
    const b = s1.xy;
    const h1 = s1.z;
    const flankR = s1.w;

    const ab = b.sub(a);
    const abLen = max(length(ab), 0.001);
    const dir = ab.div(abLen);

    const rel = p.sub(a);
    const along = dot(rel, dir);
    const t = clamp(along.div(abLen), 0.0, 1.0);
    const perp = rel.y.mul(dir.x).sub(rel.x.mul(dir.y));
    const beyond = abs(along.sub(t.mul(abLen)));

    const flank = select(perp.lessThan(0.0), flankL, flankR);
    const endFlank = flankL.add(flankR).mul(0.58);
    const dnPerp = perp.div(flank);
    const dnBeyond = beyond.div(endFlank);
    const d = sqrt(dnPerp.mul(dnPerp).add(dnBeyond.mul(dnBeyond)).add(0.006));

    const ridgeBaseH = mix(h0, h1, t);
    const atten = exp(pow(d, 0.89).mul(-0.96)).div(float(1.0).add(d.mul(d).mul(0.22)));
    const hSeg = ridgeBaseH.mul(atten);

    const k = float(0.92);
    const smH = clamp(float(0.5).add(hSeg.sub(baseH).mul(0.5 / 0.92)), 0.0, 1.0);
    baseH.assign(mix(baseH, hSeg, smH).add(smH.mul(float(1.0).sub(smH)).mul(k)));

    const alongMask = select(
      beyond.lessThan(1.5),
      float(1.0),
      exp(pow(beyond.sub(1.5).div(flank.mul(0.65)), 2.0).negate())
    );
    const c = exp(pow(abs(perp).div(flank.mul(0.26)), 1.35).negate())
      .mul(alongMask)
      .mul(min(1.0, hSeg.div(20.0)));
    crestAcc.assign(max(crestAcc, c));
  });

  const troughCarve = float(0.0).toVar();
  Loop(troughCount, ({ i }) => {
    const [g0, g1] = fetchTroughPair(i);

    const a = g0.xy;
    const b = g0.zw;
    const width = g1.x;
    const depth = g1.y;

    const ab = b.sub(a);
    const abLen = max(length(ab), 0.001);
    const dir = ab.div(abLen);
    const rel = vec2(wx, wz).sub(a);
    const t = clamp(dot(rel, dir).div(abLen), 0.0, 1.0);
    const closest = a.add(ab.mul(t));
    const dist = length(vec2(wx, wz).sub(closest));
    troughCarve.addAssign(depth.mul(exp(dist.mul(dist).div(width.mul(width)).negate())));
  });

  const rMacro = erodedRidgedFbmTSL(vec2(wx.mul(0.036).add(5.2), wz.mul(0.036).sub(4.8)));
  const rCouloir = erodedRidgedFbmTSL(vec2(wx.mul(0.092).add(11.4), wz.mul(0.092).sub(7.8)));
  const rCrag = erodedRidgedFbmTSL(vec2(wx.mul(0.24).sub(3.2), wz.mul(0.24).add(19.1)));

  const rangeBelt = smoothstep(124.0, 28.0, abs(wz)).mul(smoothstep(204.0, 130.0, abs(wx)));
  const foothills = rMacro.mul(7.6).mul(rangeBelt);

  const slopeMask = smoothstep(1.8, 14.0, baseH);
  const couloirCarve = rCouloir.sub(0.46).mul(4.9).mul(slopeMask)
    .add(rCrag.sub(0.44).mul(2.0).mul(smoothstep(4.0, 20.0, baseH)));

  const edgeX = smoothstep(WORLD_W * 0.5, WORLD_W * 0.40, abs(wx));
  const edgeZ = smoothstep(WORLD_D * 0.5, WORLD_D * 0.38, abs(wz));
  const edgeMask = edgeX.mul(edgeZ);

  const kFoot = float(1.8);
  const smFoot = clamp(float(0.5).add(foothills.sub(baseH).mul(0.5 / 1.8)), 0.0, 1.0);
  const combined = mix(baseH, foothills, smFoot).add(smFoot.mul(float(1.0).sub(smFoot)).mul(kFoot));

  const finalH = max(0.0, combined.add(couloirCarve).sub(troughCarve).mul(edgeMask));
  const gully = clamp(float(0.52).sub(couloirCarve.mul(0.24)).add(troughCarve.mul(0.08)), 0.0, 1.0);
  const snowBias = clamp(
    smoothstep(8.5, 24.0, finalH).mul(0.78).add(gully.mul(0.36)).sub(crestAcc.mul(0.22)),
    0.0,
    1.0
  );

  return vec4(finalH, clamp(crestAcc.add(rCrag.mul(0.18).mul(slopeMask)), 0.0, 1.0), gully, snowBias);
}

/**
 * Create and populate the 3072x2048 procedural terrain texture on the GPU
 * (WebGPU Compute Shader or WebGL2 GPU RenderTarget quad).
 */
export function buildTerrainField(renderer, segments) {
  const segCount = segments.length;
  const segData = new Float32Array(segCount * 8);
  for (let i = 0; i < segCount; i++) {
    const s = segments[i];
    const base = i * 8;
    segData[base + 0] = s.x0;
    segData[base + 1] = s.z0;
    segData[base + 2] = s.h0;
    segData[base + 3] = s.flankL;
    segData[base + 4] = s.x1;
    segData[base + 5] = s.z1;
    segData[base + 6] = s.h1;
    segData[base + 7] = s.flankR;
  }

  const troughCount = GLACIAL_TROUGHS.length;
  const troughData = new Float32Array(troughCount * 8);
  for (let i = 0; i < troughCount; i++) {
    const g = GLACIAL_TROUGHS[i];
    const base = i * 8;
    troughData[base + 0] = g.x0;
    troughData[base + 1] = g.z0;
    troughData[base + 2] = g.x1;
    troughData[base + 3] = g.z1;
    troughData[base + 4] = g.width;
    troughData[base + 5] = g.depth;
  }

  const isWebGPU = renderer.backend?.isWebGPUBackend === true;

  if (isWebGPU) {
    const storageTexture = new THREE.StorageTexture(TEX_W, TEX_H);
    storageTexture.type = THREE.HalfFloatType;
    storageTexture.format = THREE.RGBAFormat;
    storageTexture.magFilter = THREE.LinearFilter;
    storageTexture.minFilter = THREE.LinearFilter;
    storageTexture.wrapS = THREE.ClampToEdgeWrapping;
    storageTexture.wrapT = THREE.ClampToEdgeWrapping;

    const segBuffer = attributeArray(segData, 'vec4');
    const troughBuffer = attributeArray(troughData, 'vec4');

    const computeTerrain = Fn(() => {
      const ix = instanceIndex.mod(TEX_W);
      const iy = instanceIndex.div(TEX_W);
      const u = ix.toFloat().add(0.5).div(TEX_W);
      const v = iy.toFloat().add(0.5).div(TEX_H);

      const wx = u.sub(0.5).mul(WORLD_W);
      const wz = v.sub(0.5).mul(WORLD_D);

      const sample = buildTerrainSampleNode(
        wx,
        wz,
        segCount,
        (i) => {
          const idx = i.mul(2);
          return [segBuffer.element(idx), segBuffer.element(idx.add(1))];
        },
        troughCount,
        (i) => {
          const idx = i.mul(2);
          return [troughBuffer.element(idx), troughBuffer.element(idx.add(1))];
        }
      );

      textureStore(storageTexture, uvec2(ix, iy), sample);
    })().compute(TEX_W * TEX_H, [64]);

    renderer.compute(computeTerrain);
    return { texture: storageTexture, usedCompute: true, texW: TEX_W, texH: TEX_H };
  }

  // GPU Render-to-Texture path for WebGL2 (instant startup at full 3072x2048 resolution)
  const segTex = new THREE.DataTexture(segData, 2, segCount, THREE.RGBAFormat, THREE.FloatType);
  segTex.magFilter = THREE.NearestFilter;
  segTex.minFilter = THREE.NearestFilter;
  segTex.flipY = false;
  segTex.needsUpdate = true;

  const troughTex = new THREE.DataTexture(troughData, 2, troughCount, THREE.RGBAFormat, THREE.FloatType);
  troughTex.magFilter = THREE.NearestFilter;
  troughTex.minFilter = THREE.NearestFilter;
  troughTex.flipY = false;
  troughTex.needsUpdate = true;

  const rt = new THREE.RenderTarget(TEX_W, TEX_H, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false
  });
  rt.texture.flipY = false;

  const bakeMat = new THREE.MeshBasicNodeMaterial();
  bakeMat.toneMapped = false;
  bakeMat.depthTest = false;
  bakeMat.depthWrite = false;
  bakeMat.colorNode = Fn(() => {
    const uvPos = uv();
    const wx = uvPos.x.sub(0.5).mul(WORLD_W);
    // WebGL2 RenderTarget textures are Y-flipped on subsequent sampling by Three.js TSL
    const wz = float(0.5).sub(uvPos.y).mul(WORLD_D);

    return buildTerrainSampleNode(
      wx,
      wz,
      segCount,
      (i) => {
        const vCoord = i.toFloat().add(0.5).div(segCount);
        return [
          textureLevel(segTex, vec2(0.25, vCoord), 0),
          textureLevel(segTex, vec2(0.75, vCoord), 0)
        ];
      },
      troughCount,
      (i) => {
        const vCoord = i.toFloat().add(0.5).div(troughCount);
        return [
          textureLevel(troughTex, vec2(0.25, vCoord), 0),
          textureLevel(troughTex, vec2(0.75, vCoord), 0)
        ];
      }
    );
  })();

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMesh = new THREE.Mesh(quadGeo, bakeMat);
  const rtScene = new THREE.Scene();
  rtScene.add(quadMesh);
  const rtCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const prevTarget = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  renderer.render(rtScene, rtCam);
  renderer.setRenderTarget(prevTarget);

  quadGeo.dispose();
  bakeMat.dispose();
  segTex.dispose();
  troughTex.dispose();

  return { texture: rt.texture, usedCompute: true, texW: TEX_W, texH: TEX_H };
}

/**
 * Create a centered XZ plane geometry with border skirts (aSkirt = 1.0) so multi-LOD
 * chunks never show T-junction seams.
 */
function createSkirtedChunkGeometry(chunkW, chunkD, segX, segZ) {
  const baseGeo = new THREE.PlaneGeometry(chunkW, chunkD, segX, segZ);
  baseGeo.rotateX(-Math.PI / 2);

  const posAttr = baseGeo.attributes.position;
  const baseVertCount = posAttr.count;
  const cols = segX + 1;
  const rows = segZ + 1;

  // Perimeter ring indices in clockwise order around the chunk
  const ring = [];
  for (let c = 0; c < cols; c++) ring.push(c);
  for (let r = 1; r < rows; r++) ring.push(r * cols + (cols - 1));
  for (let c = cols - 2; c >= 0; c--) ring.push((rows - 1) * cols + c);
  for (let r = rows - 2; r >= 1; r--) ring.push(r * cols);

  const ringCount = ring.length;
  const totalVerts = baseVertCount + ringCount;
  const positions = new Float32Array(totalVerts * 3);
  positions.set(posAttr.array);

  const skirtFlags = new Float32Array(totalVerts);
  for (let i = 0; i < ringCount; i++) {
    const srcIdx = ring[i];
    const dstIdx = baseVertCount + i;
    positions[dstIdx * 3 + 0] = positions[srcIdx * 3 + 0];
    positions[dstIdx * 3 + 1] = positions[srcIdx * 3 + 1];
    positions[dstIdx * 3 + 2] = positions[srcIdx * 3 + 2];
    skirtFlags[dstIdx] = 1.0;
  }

  const baseIndices = baseGeo.index.array;
  const indices = new Uint32Array(baseIndices.length + ringCount * 6);
  indices.set(baseIndices);

  let ptr = baseIndices.length;
  for (let i = 0; i < ringCount; i++) {
    const next = (i + 1) % ringCount;
    const t0 = ring[i];
    const t1 = ring[next];
    const b0 = baseVertCount + i;
    const b1 = baseVertCount + next;
    indices[ptr++] = t0;
    indices[ptr++] = b0;
    indices[ptr++] = t1;
    indices[ptr++] = t1;
    indices[ptr++] = b0;
    indices[ptr++] = b1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSkirt', new THREE.BufferAttribute(skirtFlags, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  baseGeo.dispose();

  return geo;
}

/**
 * Split the range into an 8x5 grid of frustum-culled 3-LOD terrain chunks
 * (256x256 near camera for 4x finer close-up ridges, 128x128 mid, 64x64 far).
 */
export function buildTerrainChunks(segments, peaks, material) {
  const COLS = 8;
  const ROWS = 5;
  const chunkW = WORLD_W / COLS;
  const chunkD = WORLD_D / ROWS;

  const highGeo = createSkirtedChunkGeometry(chunkW, chunkD, 256, 256);
  const medGeo = createSkirtedChunkGeometry(chunkW, chunkD, 128, 128);
  const lowGeo = createSkirtedChunkGeometry(chunkW, chunkD, 64, 64);

  const group = new THREE.Group();
  group.name = 'terrain-chunks';

  const chunks = [];
  for (let row = 0; row < ROWS; row++) {
    const minZ = -WORLD_D * 0.5 + row * chunkD;
    const cz = minZ + chunkD * 0.5;

    for (let col = 0; col < COLS; col++) {
      const minX = -WORLD_W * 0.5 + col * chunkW;
      const cx = minX + chunkW * 0.5;

      let maxH = 1.0;
      for (let sz = 0; sz <= 6; sz++) {
        const wz = minZ + (sz / 6) * chunkD;
        for (let sx = 0; sx <= 6; sx++) {
          const wx = minX + (sx / 6) * chunkW;
          const h = evaluateTerrainCPU(wx, wz, segments).height;
          if (h > maxH) maxH = h;
        }
      }

      for (const p of peaks) {
        if (
          p.worldX >= minX - 4 &&
          p.worldX <= minX + chunkW + 4 &&
          p.worldZ >= minZ - 4 &&
          p.worldZ <= minZ + chunkD + 4 &&
          p.worldY > maxH
        ) {
          maxH = p.worldY;
        }
      }

      const worldBox = new THREE.Box3(
        new THREE.Vector3(minX, -1.5, minZ),
        new THREE.Vector3(minX + chunkW, maxH + 2.0, minZ + chunkD)
      );

      const mesh = new THREE.Mesh(medGeo, material);
      mesh.position.set(cx, 0, cz);
      // Skip Three.js per-mesh sphere cull because we perform exact worldBox frustum culling below
      mesh.frustumCulled = false;
      group.add(mesh);

      chunks.push({ mesh, worldBox });
    }
  }

  const frustum = new THREE.Frustum();
  const projScreenMatrix = new THREE.Matrix4();

  function update(camera) {
    camera.updateMatrixWorld();
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);

    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const visible = frustum.intersectsBox(c.worldBox);
      c.mesh.visible = visible;
      if (!visible) continue;

      const dist = c.worldBox.distanceToPoint(camera.position);
      const nextGeo = dist < 85 ? highGeo : dist < 175 ? medGeo : lowGeo;
      if (c.mesh.geometry !== nextGeo) {
        c.mesh.geometry = nextGeo;
      }
    }
  }

  return { group, update };
}
