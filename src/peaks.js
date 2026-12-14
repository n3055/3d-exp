export const WORLD_W = 420;
export const WORLD_D = 260;
export const BASE_ELEVATION_M = 3800;
export const METERS_PER_UNIT = 135;

const DEG = Math.PI / 180;

/**
 * All 14 Eight-Thousanders positioned in a continuous Karakoram–Himalayan corridor
 * with real-world relative cluster geometry, asymmetric ridge DNA, sub-peaks,
 * and geological rock-palette traits.
 *
 * Angle convention: 0 rad = East (+X), +PI/2 = South (+Z), -PI/2 = North (-Z), ±PI = West (-X).
 * Each ridge arm: { angleDeg, len, startRatio?, endRatio, flankL, flankR, offsetX?, offsetZ? }
 *   flankL = width on left side of ray (facing CCW/northward when pointing East)
 *   flankR = width on right side of ray (facing CW/southward when pointing East)
 */
export const PEAKS = [
  {
    rank: 1,
    id: 'everest',
    name: 'Mount Everest',
    elevation: 8849,
    prominence: 8849,
    range: 'Mahalangur Himal',
    country: 'Nepal / China',
    firstAscent: 1953,
    x: 124,
    z: -14,
    // Dark Qomolangma limestone + iconic ochre Yellow Band (~8200m) + dark Rongbuk gneiss
    rockProfile: { baseTint: [0.09, 0.10, 0.12], bandElevM: 8250, bandColor: [0.48, 0.36, 0.21], bandStrength: 0.72, eastSnowBias: 0.22 },
    blurb: 'Three-sided pyramid (West Shoulder, NE Ridge Three Steps, SE Ridge & South Col) with Yellow Band strata and Western Cwm cirque.',
    view: { yaw: -0.58, pitch: 0.22, distance: 56 },
    ridges: [
      // West Ridge -> West Shoulder -> Lho La (-165° curving WNW)
      { angleDeg: -162, len: 25, endRatio: 0.28, flankL: 6.8, flankR: 8.6 },
      { angleDeg: -154, len: 14, startRatio: 0.66, endRatio: 0.22, flankL: 6.2, flankR: 7.5, offsetX: -10, offsetZ: -3.2 },
      // Northeast Ridge (Three Steps -> NE Shoulder -> Pinnacles)
      { angleDeg: -48, len: 26, endRatio: 0.25, flankL: 8.4, flankR: 6.2 },
      // North Ridge spur off NE Shoulder -> North Col -> Changtse (-90.5° -> -105°)
      { angleDeg: -94, len: 18, startRatio: 0.78, endRatio: 0.44, flankL: 6.5, flankR: 7.4, offsetX: 3.5, offsetZ: -4.0 },
      { angleDeg: -106, len: 14, startRatio: 0.56, endRatio: 0.22, flankL: 7.2, flankR: 6.8, offsetX: 2.0, offsetZ: -16.0 },
      // Southeast Ridge -> South Summit -> South Col (+66°..+78°)
      { angleDeg: 74, len: 13, endRatio: 0.72, flankL: 6.6, flankR: 7.8 },
      // Southwest buttress rib above Western Cwm
      { angleDeg: 130, len: 14, startRatio: 0.74, endRatio: 0.24, flankL: 6.2, flankR: 6.2 }
    ]
  },
  {
    rank: 2,
    id: 'k2',
    name: 'K2',
    elevation: 8611,
    prominence: 4020,
    range: 'Baltoro Karakoram',
    country: 'Pakistan / China',
    firstAscent: 1954,
    x: -134,
    z: -44,
    // Dark charcoal K2 gneiss & Black Pyramid contrasting with steep white/blue ice flutes
    rockProfile: { baseTint: [0.06, 0.065, 0.08], bandElevM: 7000, bandColor: [0.05, 0.055, 0.07], bandStrength: 0.55, eastSnowBias: 0.14 },
    blurb: 'Steep four-sided dark-gneiss pyramid with Abruzzi Spur, Black Pyramid, upper Shoulder shelf, and sheer East/South walls.',
    view: { yaw: 0.28, pitch: 0.23, distance: 56 },
    ridges: [
      // Abruzzi Spur (SE, +48°) with Shoulder shelf
      { angleDeg: 48, len: 25, endRatio: 0.20, flankL: 5.4, flankR: 7.2 },
      // Cesen / SSE Spur (+68°)
      { angleDeg: 68, len: 20, startRatio: 0.84, endRatio: 0.18, flankL: 5.2, flankR: 5.8 },
      // Magic Line SW Pillar (+122°) toward Angel Peak
      { angleDeg: 122, len: 22, endRatio: 0.19, flankL: 5.6, flankR: 5.2 },
      // West Ridge (-168°) toward Savoia Saddle
      { angleDeg: -168, len: 24, endRatio: 0.24, flankL: 7.2, flankR: 5.2 },
      // North Ridge (-80°) into Xinjiang
      { angleDeg: -80, len: 26, endRatio: 0.22, flankL: 6.4, flankR: 6.6 },
      // Northeast Ridge (-25°) toward Skyang La / Skyang Kangri
      { angleDeg: -25, len: 27, endRatio: 0.26, flankL: 7.0, flankR: 5.0 },
      // Skyang Kangri satellite (7,545m) at -45°
      { angleDeg: -45, len: 14, startRatio: 0.62, endRatio: 0.24, flankL: 6.8, flankR: 6.8, offsetX: 11, offsetZ: -11 }
    ]
  },
  {
    rank: 3,
    id: 'kangchenjunga',
    name: 'Kangchenjunga',
    elevation: 8586,
    prominence: 3922,
    range: 'Kangchenjunga Himal',
    country: 'Nepal / India',
    firstAscent: 1955,
    x: 176,
    z: 14,
    rockProfile: { baseTint: [0.10, 0.11, 0.14], bandElevM: 7600, bandColor: [0.34, 0.30, 0.24], bandStrength: 0.40, eastSnowBias: 0.16 },
    blurb: 'Colossal four-ridge cross (Yalung Kang, Central & South >8,475 m treasures) dividing Zemu, Talung, Yalung, and Kangchenjunga glaciers.',
    view: { yaw: -0.45, pitch: 0.23, distance: 66 },
    ridges: [
      // North Ridge (-78°) toward Twins & Nepal Peak
      { angleDeg: -78, len: 29, endRatio: 0.26, flankL: 8.8, flankR: 6.8 },
      // Yalung Kang West Crown (8,505m, -164°) & Kangbachen (-156°)
      { angleDeg: -162, len: 28, startRatio: 0.96, endRatio: 0.28, flankL: 8.0, flankR: 7.2 },
      // Central & South Summit Crest (8,482m / 8,476m along +59°) -> South Ridge (+108°)
      { angleDeg: 59, len: 9, startRatio: 0.96, endRatio: 0.92, flankL: 7.4, flankR: 8.6 },
      { angleDeg: 108, len: 24, startRatio: 0.90, endRatio: 0.24, flankL: 6.6, flankR: 8.8, offsetX: 4.5, offsetZ: 7.5 },
      // East Ridge (+22°) from South Summit toward Zemu Kang & Simvu
      { angleDeg: 22, len: 27, startRatio: 0.86, endRatio: 0.24, flankL: 5.8, flankR: 7.8, offsetX: 3.5, offsetZ: 5.5 },
      // Subordinate NE Spur into Zemu Glacier
      { angleDeg: -25, len: 18, startRatio: 0.72, endRatio: 0.20, flankL: 6.4, flankR: 6.4 }
    ]
  },
  {
    rank: 4,
    id: 'lhotse',
    name: 'Lhotse',
    elevation: 8516,
    prominence: 610,
    range: 'Mahalangur Himal',
    country: 'Nepal / China',
    firstAscent: 1956,
    x: 130,
    z: 4,
    rockProfile: { baseTint: [0.08, 0.09, 0.12], bandElevM: 7850, bandColor: [0.42, 0.33, 0.21], bandStrength: 0.55, eastSnowBias: 0.20 },
    blurb: 'Serrated Lhotse–Nuptse wall plunging 3,200 m down the rocky South Face vs. the blue-ice Western Cwm Lhotse Face.',
    view: { yaw: 0.20, pitch: 0.22, distance: 54 },
    ridges: [
      // South Col Link north toward Everest (-95°)
      { angleDeg: -95, len: 14, endRatio: 0.72, flankL: 7.4, flankR: 5.4 },
      // Lhotse–Nuptse Wall (-173° WNW): sheer rocky South Face (flankL) vs icy Western Cwm slope (flankR)
      { angleDeg: -173, len: 26, startRatio: 0.92, endRatio: 0.62, flankL: 4.5, flankR: 8.6 },
      // Lhotse Middle (8,414m) & Lhotse Shar (8,383m) ESE crest (+16°)
      { angleDeg: 16, len: 12, startRatio: 0.96, endRatio: 0.88, flankL: 6.4, flankR: 4.6 },
      { angleDeg: 14, len: 17, startRatio: 0.84, endRatio: 0.28, flankL: 6.8, flankR: 4.8, offsetX: 11.0, offsetZ: 3.2 },
      // Steep South Buttress rib dropping into Imja basin
      { angleDeg: 95, len: 14, startRatio: 0.72, endRatio: 0.16, flankL: 4.6, flankR: 4.8 }
    ]
  },
  {
    rank: 5,
    id: 'makalu',
    name: 'Makalu',
    elevation: 8485,
    prominence: 2386,
    range: 'Mahalangur Himal',
    country: 'Nepal / China',
    firstAscent: 1955,
    x: 156,
    z: -34,
    // "The Great Black": dark gneiss/schist cut by pale Miocene leucogranite veins
    rockProfile: { baseTint: [0.055, 0.06, 0.075], bandElevM: 7300, bandColor: [0.36, 0.36, 0.39], bandStrength: 0.45, eastSnowBias: 0.15 },
    blurb: 'Isolated four-sided dark-granite horn ("Maha Kala") with sheer West Pillar, Makalu La saddle to Kangchungtse, and Barun basin.',
    view: { yaw: 0.62, pitch: 0.23, distance: 54 },
    ridges: [
      // NW Ridge (-122°) -> Makalu La -> Kangchungtse (7,678m)
      { angleDeg: -120, len: 22, endRatio: 0.48, flankL: 5.8, flankR: 7.4 },
      { angleDeg: -108, len: 12, startRatio: 0.64, endRatio: 0.26, flankL: 6.5, flankR: 6.5, offsetX: -7.0, offsetZ: -12.0 },
      // NE Ridge (-42°) -> Chomo Lonzo (7,804m)
      { angleDeg: -42, len: 22, endRatio: 0.32, flankL: 7.0, flankR: 5.6 },
      { angleDeg: -68, len: 14, startRatio: 0.66, endRatio: 0.25, flankL: 6.4, flankR: 6.4, offsetX: 7.0, offsetZ: -14.0 },
      // SE Ridge (+45°)
      { angleDeg: 45, len: 25, endRatio: 0.21, flankL: 6.6, flankR: 5.4 },
      // Steep West Pillar (+172°) & SW Buttress (+132°) above Barun Glacier
      { angleDeg: 172, len: 18, endRatio: 0.18, flankL: 4.8, flankR: 5.2 },
      { angleDeg: 132, len: 19, endRatio: 0.19, flankL: 4.6, flankR: 5.4 }
    ]
  },
  {
    rank: 6,
    id: 'cho-oyu',
    name: 'Cho Oyu',
    elevation: 8188,
    prominence: 2340,
    range: 'Mahalangur Himal',
    country: 'Nepal / China',
    firstAscent: 1954,
    x: 88,
    z: 8,
    rockProfile: { baseTint: [0.11, 0.12, 0.15], bandElevM: 7450, bandColor: [0.42, 0.34, 0.22], bandStrength: 0.45, eastSnowBias: 0.08 },
    blurb: 'Broad, flat-crowned 900 m NW–SE summit snow dome ("Turquoise Goddess") with gentle NW ramp and sheer 3,000 m SW cliff above Ngozumpa Glacier.',
    view: { yaw: -0.28, pitch: 0.22, distance: 56 },
    ridges: [
      // Broad summit plateau spine (NW–SE, gentle drop across summit dome)
      { angleDeg: -138, len: 8, startRatio: 0.98, endRatio: 0.90, flankL: 9.8, flankR: 7.6 },
      // Northwest Ridge normal route (-142°): broad gentle Tibetan snow ramp
      { angleDeg: -142, len: 24, startRatio: 0.88, endRatio: 0.26, flankL: 10.6, flankR: 7.2, offsetX: -5.5, offsetZ: -5.0 },
      // ENE Border Crest (-27° -> -3°) toward Ngozumpa Kang & Gyachung Kang
      { angleDeg: -18, len: 26, endRatio: 0.44, flankL: 8.6, flankR: 6.4 },
      // SE Ridge (+50°) bounding Ngozumpa cirque
      { angleDeg: 50, len: 22, endRatio: 0.22, flankL: 7.2, flankR: 5.8 },
      // Steep SW Buttress (+135°) & West Ridge (+168°)
      { angleDeg: 135, len: 20, endRatio: 0.18, flankL: 5.4, flankR: 5.8 },
      { angleDeg: 168, len: 21, endRatio: 0.22, flankL: 5.6, flankR: 7.2 }
    ]
  },
  {
    rank: 7,
    id: 'dhaulagiri',
    name: 'Dhaulagiri I',
    elevation: 8167,
    prominence: 3357,
    range: 'Dhaulagiri Himal',
    country: 'Nepal',
    firstAscent: 1960,
    x: -44,
    z: 22,
    // Pale limestone/dolomite "White Mountain"
    rockProfile: { baseTint: [0.18, 0.18, 0.20], bandElevM: 7600, bandColor: [0.36, 0.34, 0.32], bandStrength: 0.35, eastSnowBias: 0.10 },
    blurb: 'Asymmetric pale-limestone "White Mountain" plunging 5,600 m into the Kali Gandaki gorge, with sweeping NE Ridge and sheer South/West walls.',
    view: { yaw: -0.42, pitch: 0.23, distance: 56 },
    ridges: [
      // Northeast Ridge (-42°) toward NE Col & Tukuche Peak: broad snow shoulder
      { angleDeg: -42, len: 28, endRatio: 0.28, flankL: 9.6, flankR: 6.6 },
      // West / WNW Ridge (-155°): razor wind-scoured ridge toward French Pass & Dhaulagiri II
      { angleDeg: -156, len: 27, endRatio: 0.24, flankL: 5.6, flankR: 8.4 },
      // Southeast Ridge (+48°)
      { angleDeg: 48, len: 24, endRatio: 0.20, flankL: 6.0, flankR: 5.4 },
      // South Pillar / SW Buttress (+122°) flanking sheer 4,000m South Face
      { angleDeg: 122, len: 19, endRatio: 0.17, flankL: 5.0, flankR: 5.2 },
      // North Pear Buttress (-105°)
      { angleDeg: -105, len: 16, endRatio: 0.22, flankL: 6.6, flankR: 6.6 }
    ]
  },
  {
    rank: 8,
    id: 'manaslu',
    name: 'Manaslu',
    elevation: 8163,
    prominence: 3092,
    range: 'Mansiri Himal',
    country: 'Nepal',
    firstAscent: 1956,
    x: 34,
    z: 18,
    rockProfile: { baseTint: [0.10, 0.11, 0.14], bandElevM: 7400, bandColor: [0.28, 0.27, 0.26], bandStrength: 0.30, eastSnowBias: 0.18 },
    blurb: 'Snow-mantled twin-horned crown (Main 8,163 m & East Pinnacle 7,992 m) with terraced NE snowfields above sheer W/SW rock headwalls.',
    view: { yaw: 0.32, pitch: 0.23, distance: 54 },
    ridges: [
      // East Pinnacle horn (7,992m at -28°) + Pungyen East Spur (-5°)
      { angleDeg: -28, len: 7, startRatio: 0.94, endRatio: 0.90, flankL: 7.4, flankR: 7.4 },
      { angleDeg: -5, len: 18, startRatio: 0.86, endRatio: 0.24, flankL: 7.6, flankR: 6.4, offsetX: 5.0, offsetZ: -2.5 },
      // Northeast Ridge normal route (-43°): broad stepped snow ramp
      { angleDeg: -43, len: 26, endRatio: 0.26, flankL: 9.2, flankR: 8.6 },
      // North Ridge (-102°) toward Manaslu North (7,157m)
      { angleDeg: -102, len: 22, endRatio: 0.34, flankL: 7.0, flankR: 6.4 },
      // South-Southeast Ridge (+78°) toward Ngadi Chuli (7,871m)
      { angleDeg: 78, len: 22, endRatio: 0.36, flankL: 6.8, flankR: 5.4 },
      // Steep SW / West Face buttress (+125°)
      { angleDeg: 125, len: 17, endRatio: 0.18, flankL: 5.0, flankR: 5.2 }
    ]
  },
  {
    rank: 9,
    id: 'nanga-parbat',
    name: 'Nanga Parbat',
    elevation: 8125,
    prominence: 4608,
    range: 'Western Himalaya',
    country: 'Pakistan',
    firstAscent: 1953,
    x: -164,
    z: 36,
    rockProfile: { baseTint: [0.085, 0.09, 0.11], bandElevM: 7100, bandColor: [0.28, 0.24, 0.22], bandStrength: 0.35, eastSnowBias: 0.14 },
    blurb: 'Western Himalayan anchor featuring the 12 km serrated Mazeno Ridge, Silbersattel–Rakhiot Peak, and the colossal 4,600 m sheer Rupal South Face.',
    view: { yaw: -0.18, pitch: 0.22, distance: 60 },
    ridges: [
      // Long serrated Mazeno Ridge (+157° WSW): sheer Rupal side (flankL) vs Diamir cirque (flankR)
      { angleDeg: 157, len: 36, endRatio: 0.34, flankL: 5.4, flankR: 8.0 },
      // East / ENE Ridge (-29° Silbersattel -> Rakhiot Peak 7,070m) hooking NE (-51°)
      { angleDeg: -29, len: 24, endRatio: 0.46, flankL: 8.8, flankR: 5.4 },
      { angleDeg: -51, len: 16, startRatio: 0.48, endRatio: 0.20, flankL: 8.0, flankR: 6.2, offsetX: 19.0, offsetZ: -10.5 },
      // North Ridge (-95° to North Peak 7,816m) curving NNW (-118° to Ganalo Peak)
      { angleDeg: -95, len: 13, endRatio: 0.72, flankL: 7.2, flankR: 7.4 },
      { angleDeg: -118, len: 16, startRatio: 0.70, endRatio: 0.26, flankL: 7.0, flankR: 7.4, offsetX: -1.2, offsetZ: -12.0 },
      // South / SE Rupal buttress (+75°): steep 4,600m drop
      { angleDeg: 75, len: 16, endRatio: 0.12, flankL: 4.8, flankR: 4.8 }
    ]
  },
  {
    rank: 10,
    id: 'annapurna',
    name: 'Annapurna I',
    elevation: 8091,
    prominence: 2984,
    range: 'Annapurna Himal',
    country: 'Nepal',
    firstAscent: 1950,
    x: -8,
    z: 36,
    // Upper dark metamorphic Rock Band (~7,250m) across the South Face
    rockProfile: { baseTint: [0.09, 0.10, 0.13], bandElevM: 7300, bandColor: [0.07, 0.07, 0.09], bandStrength: 0.58, eastSnowBias: 0.12 },
    blurb: 'Serrated W–E crest (Main–Central–East–Roc Noir) with Annapurna Fang & Machapuchare guarding the Sanctuary glacial amphitheater.',
    view: { yaw: 0.12, pitch: 0.22, distance: 58 },
    ridges: [
      // Serrated W–E Summit Spine (Main -> Central -> East -> Roc Noir -> Glacier Dome)
      { angleDeg: -7, len: 10, startRatio: 0.96, endRatio: 0.90, flankL: 8.6, flankR: 4.8 },
      { angleDeg: -22, len: 20, startRatio: 0.88, endRatio: 0.52, flankL: 8.4, flankR: 5.0, offsetX: 9.5, offsetZ: -1.2 },
      // Fang (+135°) -> Annapurna South (+85°) Sanctuary west rim
      { angleDeg: 135, len: 15, endRatio: 0.66, flankL: 5.2, flankR: 7.2 },
      { angleDeg: 85, len: 20, startRatio: 0.64, endRatio: 0.34, flankL: 5.4, flankR: 7.4, offsetX: -10.5, offsetZ: 10.5 },
      // NW Nilgiri Spur (-144°)
      { angleDeg: -144, len: 24, endRatio: 0.26, flankL: 7.8, flankR: 8.2 },
      // Machapuchare eastern Sanctuary portal (+42°, 6,993m outlier)
      { angleDeg: 42, len: 14, startRatio: 0.52, endRatio: 0.20, flankL: 5.6, flankR: 5.6, offsetX: 20.0, offsetZ: 17.5 }
    ]
  },
  {
    rank: 11,
    id: 'gasherbrum-i',
    name: 'Gasherbrum I',
    elevation: 8080,
    prominence: 2155,
    range: 'Baltoro Karakoram',
    country: 'Pakistan / China',
    firstAscent: 1958,
    x: -66,
    z: -16,
    rockProfile: { baseTint: [0.09, 0.10, 0.13], bandElevM: 7450, bandColor: [0.22, 0.20, 0.21], bandStrength: 0.30, eastSnowBias: 0.18 },
    blurb: 'Hidden Peak — sharp Karakoram pyramidal horn with Japanese Couloir NW Ridge, Urdok SE Ridge, and steep mixed SW big-wall.',
    view: { yaw: 0.44, pitch: 0.23, distance: 53 },
    ridges: [
      // NW Ridge (-140°) toward Gasherbrum La & GII
      { angleDeg: -140, len: 22, endRatio: 0.38, flankL: 6.2, flankR: 6.8 },
      // SE / Urdok Ridge (+40°) toward Urdok I (7,250m)
      { angleDeg: 40, len: 25, endRatio: 0.28, flankL: 5.6, flankR: 7.6 },
      // SSE Roch Arête Spur (+68°) toward Conway Saddle
      { angleDeg: 68, len: 20, endRatio: 0.24, flankL: 6.2, flankR: 5.8 },
      // SSW Hidden Sud Spur (+118°)
      { angleDeg: 118, len: 19, endRatio: 0.26, flankL: 5.4, flankR: 4.8 },
      // Steep N/NE spur into Urdok Glacier (-65°)
      { angleDeg: -65, len: 18, endRatio: 0.19, flankL: 5.6, flankR: 5.6 }
    ]
  },
  {
    rank: 12,
    id: 'broad-peak',
    name: 'Broad Peak',
    elevation: 8051,
    prominence: 1701,
    range: 'Baltoro Karakoram',
    country: 'Pakistan / China',
    firstAscent: 1957,
    x: -108,
    z: -14,
    rockProfile: { baseTint: [0.09, 0.10, 0.13], bandElevM: 7300, bandColor: [0.20, 0.21, 0.24], bandStrength: 0.28, eastSnowBias: 0.15 },
    blurb: 'Massive >1.5 km NNW–SSE horizontal wall (North 7,490 m, Central 8,011 m, Main 8,051 m) above the Godwin-Austen Glacier.',
    view: { yaw: -0.62, pitch: 0.22, distance: 55 },
    ridges: [
      // Elongated NNW–SSE Triple-Summit Wall: North (-105°) -> Central -> Main -> South (+82°)
      { angleDeg: -115, len: 14, startRatio: 0.96, endRatio: 0.72, flankL: 8.6, flankR: 4.8 },
      { angleDeg: -115, len: 14, startRatio: 0.72, endRatio: 0.24, flankL: 8.2, flankR: 5.0, offsetX: -5.5, offsetZ: -12.0 },
      { angleDeg: 82, len: 18, startRatio: 0.94, endRatio: 0.30, flankL: 4.8, flankR: 8.6 },
      // West Spur normal route (+162°) descending toward Godwin-Austen Glacier
      { angleDeg: 162, len: 21, endRatio: 0.22, flankL: 7.4, flankR: 7.4 },
      // Parallel SW rib (+140°)
      { angleDeg: 140, len: 18, startRatio: 0.78, endRatio: 0.20, flankL: 6.4, flankR: 6.6 }
    ]
  },
  {
    rank: 13,
    id: 'gasherbrum-ii',
    name: 'Gasherbrum II',
    elevation: 8035,
    prominence: 1524,
    range: 'Baltoro Karakoram',
    country: 'Pakistan / China',
    firstAscent: 1956,
    x: -84,
    z: 0,
    rockProfile: { baseTint: [0.11, 0.12, 0.14], bandElevM: 7400, bandColor: [0.30, 0.28, 0.24], bandStrength: 0.32, eastSnowBias: 0.12 },
    blurb: 'Symmetrical snow-draped pyramid with Banana Ridge SW normal route, GII East sub-peak (7,758 m), and steep rocky North/NW faces toward GIII.',
    view: { yaw: -0.22, pitch: 0.23, distance: 52 },
    ridges: [
      // Southwest Ridge / Banana Ridge (+135°): smooth sweeping snow/ice crest
      { angleDeg: 135, len: 23, endRatio: 0.24, flankL: 7.6, flankR: 7.2 },
      // ESE Ridge (+19°) to GII East (7,758m) -> curving SE (+50°) to Gasherbrum La
      { angleDeg: 19, len: 9, startRatio: 0.94, endRatio: 0.78, flankL: 5.8, flankR: 6.8 },
      { angleDeg: 50, len: 14, startRatio: 0.76, endRatio: 0.36, flankL: 5.8, flankR: 6.8, offsetX: 8.2, offsetZ: 2.8 },
      // WNW Ridge (-172°) to Gasherbrum III (7,952m) & GIV
      { angleDeg: -172, len: 18, endRatio: 0.56, flankL: 6.8, flankR: 5.0 },
      // Steep rocky North Ridge (-88°)
      { angleDeg: -88, len: 18, endRatio: 0.20, flankL: 5.6, flankR: 5.6 }
    ]
  },
  {
    rank: 14,
    id: 'shishapangma',
    name: 'Shishapangma',
    elevation: 8027,
    prominence: 2897,
    range: 'Jugal Himal',
    country: 'China',
    firstAscent: 1964,
    x: 64,
    z: -32,
    rockProfile: { baseTint: [0.10, 0.11, 0.14], bandElevM: 7300, bandColor: [0.28, 0.26, 0.24], bandStrength: 0.28, eastSnowBias: 0.14 },
    blurb: 'WNW–ESE knife-edge triple crest (West–Central–Main) with broad Tibetan north glacier ramps above Yebokangal vs. a 2,200 m ≥50° Southwest wall.',
    view: { yaw: 0.30, pitch: 0.23, distance: 54 },
    ridges: [
      // WNW-ESE Triple-Summit Crest (-157° to +23°): gentle North flank vs 50°+ SW wall
      { angleDeg: -157, len: 10, startRatio: 0.96, endRatio: 0.88, flankL: 4.8, flankR: 9.8 },
      { angleDeg: 23, len: 12, startRatio: 0.94, endRatio: 0.52, flankL: 9.4, flankR: 4.8 },
      // Northwest Ridge (-135°) moderate snow ramp toward Tibetan Plateau
      { angleDeg: -135, len: 24, startRatio: 0.86, endRatio: 0.25, flankL: 8.2, flankR: 9.6, offsetX: -7.5, offsetZ: -3.2 },
      // Northeast Ridge (-45°)
      { angleDeg: -45, len: 21, endRatio: 0.24, flankL: 8.4, flankR: 7.2 },
      // Southeast Ridge (+48°) jagged corniced ridge above Nyanang Phu
      { angleDeg: 48, len: 24, endRatio: 0.20, flankL: 6.4, flankR: 4.8 }
    ]
  }
];

/**
 * Connecting tectonic saddles and subsidiary massifs (e.g. Gasherbrum IV, Molamenqing,
 * Gyachung Kang) linking the 14 eight-thousanders into one continuous Himalayan–Karakoram range.
 */
const CONNECTING_RIDGES = [
  // K2 <-> Broad Peak <-> Gasherbrum II <-> Gasherbrum I (Baltoro–Godwin-Austen arc)
  { x0: -134, z0: -44, h0: 15, x1: -108, z1: -14, h1: 14, flankL: 11, flankR: 11 },
  { x0: -108, z0: -14, h0: 14, x1: -84, z1: 0, h1: 15, flankL: 12, flankR: 12 },
  { x0: -84, z0: 0, h0: 16, x1: -66, z1: -16, h1: 16, flankL: 11, flankR: 11 },
  // Gasherbrum IV (7,925m sentinel W of GI/GII)
  { x0: -96, z0: -2, h0: 25.5, x1: -106, z1: 10, h1: 12, flankL: 6.8, flankR: 6.8 },
  // Nanga Parbat <-> Karakoram corridor
  { x0: -164, z0: 36, h0: 14, x1: -116, z1: 18, h1: 9, flankL: 15, flankR: 15 },
  { x0: -116, z0: 18, h0: 9, x1: -72, z1: 18, h1: 8, flankL: 15, flankR: 15 },
  // Central Nepal corridor (Dhaulagiri <-> Annapurna <-> Manaslu <-> Shishapangma)
  { x0: -72, z0: 18, h0: 8, x1: -44, z1: 22, h1: 13, flankL: 14, flankR: 14 },
  { x0: -44, z0: 22, h0: 11, x1: -8, z1: 36, h1: 12, flankL: 12, flankR: 12 }, // Kali Gandaki gap kept deeper
  { x0: -8, z0: 36, h0: 14, x1: 34, z1: 18, h1: 13, flankL: 13, flankR: 13 },
  { x0: 34, z0: 18, h0: 13, x1: 64, z1: -32, h1: 12, flankL: 14, flankR: 14 },
  // Jugal <-> Mahalangur (Shishapangma <-> Cho Oyu <-> Gyachung Kang <-> Everest <-> Lhotse <-> Makalu <-> Kangchenjunga)
  { x0: 64, z0: -32, h0: 13, x1: 88, z1: 8, h1: 14, flankL: 14, flankR: 14 },
  { x0: 88, z0: 8, h0: 18, x1: 110, z1: 0, h1: 23, flankL: 10, flankR: 10 }, // Gyachung Kang link
  { x0: 110, z0: 0, h0: 18, x1: 124, z1: -14, h1: 18, flankL: 11, flankR: 11 },
  { x0: 124, z0: -14, h0: 26, x1: 130, z1: 4, h1: 26, flankL: 9.0, flankR: 9.0 }, // Everest-Lhotse South Col
  { x0: 124, z0: -14, h0: 17, x1: 156, z1: -34, h1: 16, flankL: 12, flankR: 12 },
  { x0: 130, z0: 4, h0: 15, x1: 176, z1: 14, h1: 16, flankL: 14, flankR: 14 },
  // Outer Tibetan & Himalayan flanks
  { x0: -195, z0: -20, h0: 8, x1: -134, z1: -44, h1: 13, flankL: 16, flankR: 16 },
  { x0: -192, z0: 56, h0: 7, x1: -164, z1: 36, h1: 12, flankL: 16, flankR: 16 },
  { x0: 176, z0: 14, h0: 13, x1: 202, z1: -12, h1: 7, flankL: 16, flankR: 16 },
  { x0: 176, z0: 14, h0: 12, x1: 196, z1: 52, h1: 6, flankL: 16, flankR: 16 }
];

/**
 * Iconic glacial troughs & gorges carved cleanly into the terrain so valley geometry
 * mirrors real Himalayan basins (Western Cwm, Godwin-Austen, Kali Gandaki, Sanctuary, Barun, Yebokangal).
 */
export const GLACIAL_TROUGHS = [
  // Western Cwm & Khumbu Glacier (SW of Everest, N of Lhotse-Nuptse wall)
  { x0: 123, z0: -3, x1: 108, z1: 8, width: 5.5, depth: 4.5 },
  // Godwin-Austen Glacier (between K2 & Broad Peak down to Concordia)
  { x0: -126, z0: -34, x1: -118, z1: 10, width: 5.8, depth: 4.2 },
  // Kali Gandaki Deep Gorge (between Dhaulagiri I & Annapurna I)
  { x0: -26, z0: 4, x1: -22, z1: 54, width: 6.5, depth: 5.8 },
  // Annapurna Sanctuary cirque basin (SE of Annapurna I Main)
  { x0: -4, z0: 46, x1: 4, z1: 58, width: 6.5, depth: 4.6 },
  // Barun Glacier basin (SW/S of Makalu)
  { x0: 144, z0: -22, x1: 154, z1: -2, width: 5.4, depth: 4.0 },
  // Yebokangal Glacier (North of Shishapangma)
  { x0: 62, z0: -42, x1: 66, z1: -68, width: 5.8, depth: 3.6 }
];

export function peakTargetHeightUnits(elevationM) {
  return (elevationM - BASE_ELEVATION_M) / METERS_PER_UNIT;
}

export function buildRidgeSegments() {
  const segments = [];

  for (const peak of PEAKS) {
    const peakH = peakTargetHeightUnits(peak.elevation);
    for (const r of peak.ridges) {
      const rad = r.angleDeg * DEG;
      const sx = peak.x + (r.offsetX ?? 0);
      const sz = peak.z + (r.offsetZ ?? 0);
      const dx = Math.cos(rad) * r.len;
      const dz = Math.sin(rad) * r.len;
      segments.push({
        x0: sx,
        z0: sz,
        h0: peakH * (r.startRatio ?? 1.0),
        x1: sx + dx,
        z1: sz + dz,
        h1: peakH * r.endRatio,
        flankL: r.flankL,
        flankR: r.flankR
      });
    }
  }

  for (const c of CONNECTING_RIDGES) {
    segments.push(c);
  }

  return segments;
}

export const OVERVIEW_CAMERA = {
  target: [4, 13, 2],
  yaw: 0.05,
  pitch: 0.28,
  distance: 270
};
