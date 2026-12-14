/**
 * Nirmal "Nimsdai" Purja — Project Possible (14 Peaks in 6 Months & 6 Days, 2019)
 * Exact summit sequence, dates, and local summit times.
 * Note: Nanga Parbat (July 3) & Cho Oyu (Sept 23) public logs omit exact HH:MM,
 * so morning push times (~09:30 and ~08:30) are marked with `approxTime: true`.
 */
export const NIMSDAI_EXPEDITION = [
  {
    order: 1,
    peakId: 'annapurna',
    phase: 'PHASE 1 · NEPAL',
    dateLabel: '23 APR 2019',
    timeLabel: '14:00',
    approxTime: false,
    minute: 14 * 60,
    note: 'First 8,000er — afternoon sun carving the South Face amphitheater.',
    cinemaView: { yaw: 0.24, pitch: 0.20, distance: 46 }
  },
  {
    order: 2,
    peakId: 'dhaulagiri',
    phase: 'PHASE 1 · NEPAL',
    dateLabel: '12 MAY 2019',
    timeLabel: '18:00',
    approxTime: false,
    minute: 18 * 60,
    note: 'Golden-hour sunset summit above the Kali Gandaki chasm.',
    cinemaView: { yaw: -0.52, pitch: 0.20, distance: 46 }
  },
  {
    order: 3,
    peakId: 'kangchenjunga',
    phase: 'PHASE 1 · NEPAL',
    dateLabel: '15 MAY 2019',
    timeLabel: '11:19',
    approxTime: false,
    minute: 11 * 60 + 19,
    note: 'High midday light across the four-ridge cross massif.',
    cinemaView: { yaw: -0.35, pitch: 0.22, distance: 54 }
  },
  {
    order: 4,
    peakId: 'everest',
    phase: '48-HOUR TRIPLE CROWN',
    dateLabel: '22 MAY 2019',
    timeLabel: '05:30',
    approxTime: false,
    minute: 5 * 60 + 30,
    note: 'First dawn rays striking the summit pyramid above shadowed Western Cwm.',
    cinemaView: { yaw: -0.60, pitch: 0.22, distance: 50 }
  },
  {
    order: 5,
    peakId: 'lhotse',
    phase: '48-HOUR TRIPLE CROWN',
    dateLabel: '22 MAY 2019',
    timeLabel: '15:45',
    approxTime: false,
    minute: 15 * 60 + 45,
    note: 'Same-day double header — 10h 15m after Everest across the South Col.',
    cinemaView: { yaw: 0.34, pitch: 0.20, distance: 43 }
  },
  {
    order: 6,
    peakId: 'makalu',
    phase: '48-HOUR TRIPLE CROWN',
    dateLabel: '24 MAY 2019',
    timeLabel: '06:00',
    approxTime: false,
    minute: 6 * 60,
    note: 'Sunrise over the four-sided dark granite horn — 3 peaks in 48 hours.',
    cinemaView: { yaw: 0.56, pitch: 0.22, distance: 44 }
  },
  {
    order: 7,
    peakId: 'nanga-parbat',
    phase: 'PHASE 2 · PAKISTAN',
    dateLabel: '03 JUL 2019',
    timeLabel: '~09:30',
    approxTime: true,
    minute: 9 * 60 + 30,
    note: 'Morning light across the 12 km Mazeno Ridge & sheer Rupal Wall.',
    cinemaView: { yaw: -0.24, pitch: 0.21, distance: 50 }
  },
  {
    order: 8,
    peakId: 'gasherbrum-i',
    phase: 'PHASE 2 · PAKISTAN',
    dateLabel: '15 JUL 2019',
    timeLabel: '08:00',
    approxTime: false,
    minute: 8 * 60,
    note: 'Crisp morning light emerging on Hidden Peak behind Gasherbrum IV.',
    cinemaView: { yaw: 0.42, pitch: 0.22, distance: 44 }
  },
  {
    order: 9,
    peakId: 'gasherbrum-ii',
    phase: 'PHASE 2 · PAKISTAN',
    dateLabel: '18 JUL 2019',
    timeLabel: '05:30',
    approxTime: false,
    minute: 5 * 60 + 30,
    note: 'Daybreak alpenglow on the snow pyramid — 3 days after Gasherbrum I.',
    cinemaView: { yaw: -0.28, pitch: 0.22, distance: 43 }
  },
  {
    order: 10,
    peakId: 'k2',
    phase: 'PHASE 2 · PAKISTAN',
    dateLabel: '24 JUL 2019',
    timeLabel: '07:50',
    approxTime: false,
    minute: 7 * 60 + 50,
    note: 'Early morning sun illuminating the Abruzzi Spur & Black Pyramid.',
    cinemaView: { yaw: 0.22, pitch: 0.22, distance: 45 }
  },
  {
    order: 11,
    peakId: 'broad-peak',
    phase: 'PHASE 2 · PAKISTAN',
    dateLabel: '26 JUL 2019',
    timeLabel: '08:50',
    approxTime: false,
    minute: 8 * 60 + 50,
    note: '48 hours after K2 — five 8,000ers in Pakistan in 23 days.',
    cinemaView: { yaw: -0.54, pitch: 0.21, distance: 45 }
  },
  {
    order: 12,
    peakId: 'cho-oyu',
    phase: 'PHASE 3 · TIBET / NEPAL',
    dateLabel: '23 SEP 2019',
    timeLabel: '~08:30',
    approxTime: true,
    minute: 8 * 60 + 30,
    note: 'Morning shadows sweeping across the 900 m Turquoise Goddess dome.',
    cinemaView: { yaw: -0.32, pitch: 0.21, distance: 46 }
  },
  {
    order: 13,
    peakId: 'manaslu',
    phase: 'PHASE 3 · TIBET / NEPAL',
    dateLabel: '27 SEP 2019',
    timeLabel: '07:50',
    approxTime: false,
    minute: 7 * 60 + 50,
    note: 'Sharp morning light hitting the twin-horned Mansiri Himal crown.',
    cinemaView: { yaw: 0.30, pitch: 0.22, distance: 44 }
  },
  {
    order: 14,
    peakId: 'shishapangma',
    phase: 'FINALE · 6 MONTHS 6 DAYS',
    dateLabel: '29 OCT 2019',
    timeLabel: '08:58',
    approxTime: false,
    minute: 8 * 60 + 58,
    note: '14/14 complete — morning sun across the final Tibetan knife-edge crest.',
    cinemaView: { yaw: 0.34, pitch: 0.21, distance: 45 }
  }
];
