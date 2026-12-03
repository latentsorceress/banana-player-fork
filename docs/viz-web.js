// Live web recreations of Banana Player's native visualizers (the app's src/viznative.cpp: the same shapes, easing
// and inks, in 640x480 units), drawn into a 2D canvas. There's no audio on the page: a deterministic synthetic song
// (a 120 BPM kick, a bass line, chords, a lead, snare and hats, with a breakdown every 32 s) stands in for the
// app's spectrum, shaped the way the app's bands are (showfreqs' log levels, the simple styles' contrast and bed cut).

const W = 640;
const H = 480;
const TOP = 252; // a level's full height (the app's VN_TOP)

// ---------------------------------------------------------------------------
// Theme inks (src/theme.cpp's BASES: BG, BUTTON, RULE, TEXT, DIM, ACCENT); the site draws every style in Dark
// ---------------------------------------------------------------------------
const THEMES = {
  dark: { bg: 0x0b0b0d, bt: 0x2a2a2f, ru: 0x2e2e34, tx: 0xc2c4ca, dm: 0x8a8c94, ac: 0xe8e4da },
};

const rgb = (n) => ({ r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 });
const css = (c, a = 1) => `rgba(${c.r},${c.g},${c.b},${a})`;
// theme::mix: c at an integer percent over `under` (C++ integer division)
const mixPct = (a, b, p) => ({
  r: a.r + Math.trunc(((b.r - a.r) * p) / 100),
  g: a.g + Math.trunc(((b.g - a.g) * p) / 100),
  b: a.b + Math.trunc(((b.b - a.b) * p) / 100),
});
// topviz.cpp's mixed(): a float t, rounded
const mixF = (a, b, t) => {
  t = Math.min(1, Math.max(0, t));
  return { r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t) };
};
function contrast(a, b) {
  const ch = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
// settings.cpp's inkOn: 10% steps towards `to` till it reaches the ratio on `on`, then on to black or white
function inkOn(c, on, to, ratio) {
  for (let k = 0; k <= 100; k += 10) { const t = mixPct(c, to, k); if (contrast(t, on) >= ratio) return t; }
  const black = { r: 0, g: 0, b: 0 }, white = { r: 255, g: 255, b: 255 };
  const far = contrast(black, on) > contrast(white, on) ? black : white;
  for (let k = 10; k <= 100; k += 10) { const t = mixPct(to, far, k); if (contrast(t, on) >= ratio) return t; }
  return far;
}
function inks(name) {
  const t = THEMES[name];
  const k = { BG: rgb(t.bg), BUTTON: rgb(t.bt), RULE: rgb(t.ru), TEXT: rgb(t.tx), DIM: rgb(t.dm), ACCENT: rgb(t.ac) };
  const light = contrast(k.BG, { r: 0, g: 0, b: 0 }) > contrast(k.BG, { r: 255, g: 255, b: 255 });
  k.light = light;
  k.INK = inkOn(k.ACCENT, k.BG, k.TEXT, 3); // settings.cpp's visualizerInk
  k.LINE = mixPct(k.RULE, k.DIM, light ? 25 : 35); // visualizerLine
  return k;
}

// ---------------------------------------------------------------------------
// The styles, all drawn in the Dark theme over the ground the Dark captures had under them (the album art's
// backdrop: a soft left-to-right fade of navy). Each style's band count is the app's (vizStyleBands)
// ---------------------------------------------------------------------------
const THEME = 'dark';
const GROUND = [0x0e1833, 0x090d19];
const STYLES = {
  ribbon:         { n: 48 },
  'peaks-yellow': { n: 64, plain: true },
  'mirror-bars':  { n: 40 },
  horizon:        { n: 20 },
  starfield:      { n: 16 },
  helix:          { n: 32 },
  lanterns:       { n: 9 },
  'dance-line':   { n: 12 },
  faders:         { n: 16 },
  grid:           { n: 17 },
};
export const VIZ_STYLE_IDS = Object.keys(STYLES);

// 'img/viz/peaks-yellow.jpg' -> 'peaks-yellow'
export function styleFromPoster(src) {
  const id = String(src || '').split('/').pop().replace(/\.[a-z]+$/i, '');
  return STYLES[id] ? id : 'ribbon';
}

// ---------------------------------------------------------------------------
// The synthetic song
// ---------------------------------------------------------------------------
const BEAT = 0.5; // 120 BPM
const BASS_NOTES = [0.17, 0.17, 0.22, 0.15, 0.19, 0.19, 0.24, 0.2];
const CHORDS = [[0.38, 0.46, 0.55], [0.36, 0.44, 0.52], [0.4, 0.48, 0.58], [0.34, 0.43, 0.5]];
const LEAD = [0.6, 0.64, 0.58, 0.66, 0.62, 0.6, 0.68, 0.56];

function hash01(a, b) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) & 0xffffff) / 16777216;
}
function vnoise(i, t) {
  const f = Math.floor(t), fr = t - f, s = fr * fr * (3 - 2 * fr);
  return hash01(i, f) * (1 - s) + hash01(i, f + 1) * s;
}
const gauss = (u, c, w) => { const d = (u - c) / w; return Math.exp(-d * d); };

// the song's moment: what's sounding, from the clock alone
function moment(t) {
  const tb = t / BEAT, beatIdx = Math.floor(tb), ph = (tb - beatIdx) * BEAT;
  const bar = Math.floor(t / 2) % 16;
  const brk = bar >= 12 && bar < 14; // a two-bar breakdown: no kick, no snare
  const fill = bar === 15;
  const kick = brk ? 0 : Math.exp(-ph / 0.11);
  const snare = !brk && beatIdx % 2 === 1 ? Math.exp(-ph / 0.14) : 0;
  const step = fill ? BEAT / 4 : BEAT / 2;
  const ph8 = t % step, n8 = Math.floor(t / step);
  const hat = Math.exp(-ph8 / 0.04) * (n8 % 2 ? 1 : 0.6) * (brk ? 0.7 : 1);
  const pluck = Math.exp(-(t % (BEAT / 2)) / 0.18);
  return {
    beatIdx, brk, kick, snare, hat,
    bass: BASS_NOTES[Math.floor(tb / 2) % 8], pluck: brk ? 0.5 : pluck,
    chord: CHORDS[Math.floor(t / 2) % 4],
    lead: LEAD[beatIdx % 8], leadEnv: Math.exp(-ph / 0.3),
  };
}

// showfreqs' level (0..252) at band position u (0 bass .. 1 treble), as the app's bands measure it (its +3 dB an
// octave slope already in)
function levelAt(m, u, i, t) {
  let db = -48 - 30 * u;
  db += 30 * m.kick * gauss(u, 0.1, 0.06) + 8 * m.kick * gauss(u, 0.25, 0.15);
  db += 20 * m.pluck * gauss(u, m.bass, 0.035) + 11 * m.pluck * gauss(u, m.bass + 0.1, 0.03);
  for (let c = 0; c < 3; c++) db += 13 * gauss(u, m.chord[c], 0.022) * (0.8 + 0.2 * Math.sin(t * 3 + c * 2));
  db += 12 * m.leadEnv * gauss(u, m.lead, 0.02);
  db += 12 * m.snare * gauss(u, 0.56, 0.22);
  const hs = Math.min(1, Math.max(0, (u - 0.72) / 0.18));
  db += 16 * m.hat * hs * hs * (3 - 2 * hs);
  db += 4 * (vnoise(i * 13 + 1, t * 14) - 0.5) + 3 * (vnoise(i * 7 + 3, t * 3) - 0.5);
  if (m.brk) db -= 5;
  return Math.min(TOP, Math.max(0, TOP * (1 + db / 120)));
}

const scratch = new Float32Array(128);
// each band's target, as vizBandTargets: plain (Peaks) or with the simple styles' contrast and the bed cut off
function bandTargets(m, t, n, plain, out) {
  for (let i = 0; i < n; i++) scratch[i] = levelAt(m, (i + 0.5) / n, i, t);
  // (Peaks' plain levels have no bed cut: the synthetic song's bed sits lower there, or its bars read as a wall)
  if (plain) for (let i = 0; i < n; i++) scratch[i] = Math.max(0, scratch[i] - 30 - 20 * (i / n));
  for (let i = 0; i < n; i++) {
    if (plain) { out[i] = scratch[i]; continue; }
    let sum = 0, cnt = 0;
    for (let j = Math.max(0, i - 1); j <= Math.min(n - 1, i + 1); j++) { sum += scratch[j]; cnt++; }
    const c = Math.min(TOP, Math.max(0, 160 + 1.5 * (scratch[i] - 160) + 4 * (scratch[i] - sum / cnt)));
    out[i] = Math.min(TOP, Math.max(0, ((c - 40) * TOP) / 212));
  }
}

// ---------------------------------------------------------------------------
// The moving state (VizStyleState and vizStep)
// ---------------------------------------------------------------------------
const GRID_ROWS = 12, GRID_BANDS = 17, STARS = 160;

function newState(id) {
  const st = STYLES[id];
  const s = {
    id, n: st.n,
    targets: new Float32Array(96), levels: new Float32Array(96), holds: new Float32Array(96),
    slow: new Float32Array(96), holdAge: new Float32Array(16),
    loud: 0, loudShown: 0, beats: 0, beatsSeen: 0, lastBeatIdx: -1,
    time: 0, sinceBeat: 0, interval: 0.55, phase: 0,
    gridRows: Array.from({ length: GRID_ROWS }, () => new Float32Array(GRID_BANDS)), gridCount: 0, gridHead: 0,
    stars: [], starV: 0,
    lnA: new Float32Array(9), lnV: new Float32Array(9), lnLv: new Float32Array(9), lnSeen: 0,
    rng: 0x9e3779b9,
  };
  for (let i = 0; i < STARS; i++) s.stars.push({ x: rand01(s) * 2 - 1, y: rand01(s) * 2 - 1, z: 0.05 + rand01(s) * 0.95 });
  return s;
}
function rand01(s) {
  let r = s.rng >>> 0;
  r ^= r << 13; r >>>= 0;
  r ^= r >>> 17;
  r ^= r << 5; r >>>= 0;
  s.rng = r;
  return (r >>> 8) / 16777216;
}

const toward = (v, target, f, k) => v + (target - v) * (1 - Math.pow(1 - f, k));
// the LED meter's easing (vizEase): up at once, down by the whole height over 0.15 s
const ease = (level, target, dt) => (target >= level ? target : Math.max(target, level - (TOP / 0.15) * dt));

// the song heard: its bands and the worker's hint (the loudness, a count of the beats)
function listen(s, t) {
  const m = moment(t);
  bandTargets(m, t, s.n, !!STYLES[s.id].plain, s.targets);
  s.loud = Math.min(1, Math.max(0, (m.brk ? 0.32 : 0.5) + 0.3 * m.kick + 0.1 * m.snare + 0.05 * m.hat));
  if (!m.brk && m.beatIdx !== s.lastBeatIdx && m.kick > 0.5) s.beats++;
  s.lastBeatIdx = m.beatIdx;
}

function step(s, dt) {
  const id = s.id, n = s.n;
  if (id === 'peaks-yellow' || id === 'mirror-bars' || id === 'horizon' || id === 'faders') {
    for (let i = 0; i < n; i++) {
      if (id === 'peaks-yellow') {
        s.levels[i] = s.targets[i];
        s.holds[i] = Math.min(250, Math.max(s.levels[i], s.holds[i] - 102 * dt));
      } else s.levels[i] = ease(s.levels[i], s.targets[i], dt);
    }
    if (id === 'faders') {
      for (let i = 0; i < n && i < 16; i++) {
        if (s.levels[i] >= s.holds[i]) { s.holds[i] = s.levels[i]; s.holdAge[i] = 0.35; }
        else if ((s.holdAge[i] -= dt) < 0) s.holds[i] = Math.max(s.levels[i], s.holds[i] - 0.55 * TOP * dt);
      }
    }
    return;
  }
  // the final ten's motions, their per-frame numbers at 30 frames a second, k frames on
  const k = dt * 30;
  let up = 0.5, down = 0.14;
  if (id === 'grid') down = 0.16;
  else if (id === 'helix') up = 0.55;
  else if (id === 'lanterns') { up = 0.6; down = 0.2; }
  else if (id === 'dance-line') down = 0.22;
  s.time += dt;
  s.sinceBeat += dt;
  const beat = s.beats !== s.beatsSeen;
  s.beatsSeen = s.beats;
  if (beat) {
    if (s.sinceBeat < 1.5) s.interval = 0.7 * s.interval + 0.3 * Math.min(1.2, Math.max(0.3, s.sinceBeat));
    s.sinceBeat = 0;
  }
  for (let i = 0; i < n; i++) s.levels[i] = toward(s.levels[i], s.targets[i], s.targets[i] > s.levels[i] ? up : down, k);
  switch (id) {
    case 'ribbon':
      for (let i = 0; i < n; i++) s.slow[i] = toward(s.slow[i], s.levels[i], 0.03, k);
      break;
    case 'grid':
      // a row every 0.1 s, the newest at gridHead
      s.phase += dt * 10;
      if (s.phase > 2) s.phase = 1;
      while (s.phase >= 1) {
        s.phase -= 1;
        s.gridHead = (s.gridHead + 1) % GRID_ROWS;
        const row = s.gridRows[s.gridHead];
        for (let i = 0; i < GRID_BANDS; i++) row[i] = i < n ? s.levels[i] / TOP : 0;
        s.gridCount = Math.min(s.gridCount + 1, GRID_ROWS);
      }
      break;
    case 'starfield':
      s.loudShown = toward(s.loudShown, s.loud, 0.25, k);
      s.starV = 0.003 + 0.03 * s.loudShown * s.loudShown;
      for (const st of s.stars) {
        st.z -= s.starV * k;
        if (st.z < 0.05) { st.z = 1; st.x = rand01(s) * 2 - 1; st.y = rand01(s) * 2 - 1; }
      }
      break;
    case 'lanterns': {
      const hit = s.beats !== s.lnSeen;
      if (hit) s.lnSeen = s.beats;
      s.loudShown = toward(s.loudShown, s.loud, 0.2, k);
      for (let i = 0; i < 7; i++) {
        const lv = Math.min(1, Math.max(0, s.levels[Math.min(i, n - 1)] / TOP));
        if (hit) s.lnV[i] += (s.beats % 2 ? 1 : -1) * (0.5 + 0.35 * hash01(i, 7)) * (0.4 + s.loudShown);
        s.lnV[i] += (-22 * s.lnA[i] - 2.4 * s.lnV[i]) * dt;
        s.lnA[i] += s.lnV[i] * dt;
        const target = Math.min(1, lv * 1.25);
        s.lnLv[i] += (target - s.lnLv[i]) * (1 - Math.exp(-dt * (target > s.lnLv[i] ? 30 : 5)));
      }
      break;
    }
    case 'dance-line':
      s.phase += (dt * Math.PI) / s.interval; // half a sway a beat
      break;
    case 'helix':
      s.loudShown = toward(s.loudShown, s.loud, 0.2, k);
      s.phase += (0.02 + 0.07 * s.loudShown) * k;
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------
// the canvas's smooth curve through the points, sampled as the app samples it (viznative's smooth())
function smooth(p, n, out) {
  out.length = 0;
  if (n < 3) { for (let i = 0; i < 2 * n; i++) out.push(p[i]); return out; }
  out.push(p[0], p[1]);
  let sx = p[0], sy = p[1];
  for (let i = 1; i < n - 1; i++) {
    const cx = p[2 * i], cy = p[2 * i + 1], ex = (p[2 * i] + p[2 * i + 2]) / 2, ey = (p[2 * i + 1] + p[2 * i + 3]) / 2;
    for (let t = 1; t <= 2; t++) {
      const u = t / 2, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
      out.push(a * sx + b * cx + c * ex, a * sy + b * cy + c * ey);
    }
    sx = ex; sy = ey;
  }
  out.push(p[2 * n - 2], p[2 * n - 1]);
  return out;
}
// a smooth path straight through the canvas (quadratic pieces through the middle points)
function curvePath(ctx, p, n) {
  ctx.moveTo(p[0], p[1]);
  for (let i = 1; i < n - 1; i++) {
    ctx.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * i + 2]) / 2, (p[2 * i + 1] + p[2 * i + 3]) / 2);
  }
  ctx.lineTo(p[2 * n - 2], p[2 * n - 1]);
}
function polyPath(ctx, p) {
  ctx.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
}
function rrPath(ctx, x0, y0, x1, y1, r) {
  r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  ctx.moveTo(x0 + r, y0);
  ctx.arcTo(x1, y0, x1, y1, r);
  ctx.arcTo(x1, y1, x0, y1, r);
  ctx.arcTo(x0, y1, x0, y0, r);
  ctx.arcTo(x0, y0, x1, y0, r);
  ctx.closePath();
}
function disc(ctx, x, y, r) {
  if (r <= 0) return;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
const rowsUpTo = (q, Hh, T, K) => {
  q = Math.floor(q);
  if (q < 1) return 0;
  return Math.min(Hh - T, Math.ceil((q * (Hh - 1 - T)) / K - 1e-9));
};

// ---------------------------------------------------------------------------
// The shapes, style by style (viznative.cpp's, in its drawing order)
// ---------------------------------------------------------------------------
const P = new Float32Array(2 * 96), Q = new Float32Array(2 * 96);
const pts = [], pts2 = [];

const DRAW = {
  // Peaks: 64 bars from the foot (8 units, a 2-unit gap), each with a 4-unit cap (TEXT) on its held peak; a faint
  // white line every 96 units over them
  'peaks-yellow'(ctx, s, k) {
    ctx.fillStyle = css(k.ACCENT);
    for (let i = 0; i < s.n; i++) {
      const bar = rowsUpTo(s.levels[i], 240, 0, 251);
      if (bar > 0) ctx.fillRect(i * 10, 480 - 2 * bar, 8, 2 * bar);
    }
    ctx.fillStyle = css(k.TEXT);
    for (let i = 0; i < s.n; i++) {
      const cap = rowsUpTo(s.holds[i], 240, 0, 251);
      ctx.fillRect(i * 10, 480 - 2 * cap - 4, 8, 4);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (let y = 96; y < 480; y += 96) ctx.fillRect(0, y, 640, 1);
  },

  // Mirror bars: 40 bars grown up and down from a centre line (DIM) by their levels
  'mirror-bars'(ctx, s, k) {
    const centre = 240, maxd = 108, pitch = 640 / s.n;
    ctx.fillStyle = css(k.DIM);
    ctx.fillRect(0, centre - 2, 640, 4);
    ctx.fillStyle = css(k.ACCENT);
    for (let i = 0; i < s.n; i++) {
      const v = Math.min(TOP, Math.max(0, s.levels[i]));
      if (v < 1) continue;
      const e = 2 * (1 + Math.floor(((v - 1) * maxd) / 250));
      const x0 = i * pitch + pitch / 8, x1 = (i + 1) * pitch - pitch / 8;
      ctx.fillRect(x0, centre - e, x1 - x0, 2 * e);
    }
  },

  // Horizon: a skyline of 40 columns (bass in the middle) on a horizon line, a low sun behind it, and under the line
  // the skyline's reflection squashed and striped
  horizon(ctx, s, k, g) {
    const SKY = 160, REF = 80, line = 2 * SKY;
    ctx.fillStyle = css(k.BUTTON);
    disc(ctx, 320, 2 * Math.trunc((SKY * 4) / 5), SKY);
    ctx.fillStyle = g;
    ctx.fillRect(0, line, 640, 480 - line);
    const rows = horizonRows;
    ctx.fillStyle = css(k.ACCENT);
    for (let c = 0; c < 40; c++) {
      const b = c < 20 ? 19 - c : c - 20;
      rows[c] = b < s.n ? rowsUpTo(Math.floor(s.levels[b] / 3), SKY, 0, 125) : 0;
      if (rows[c] > 0) ctx.fillRect(c * 16, line - 2 * rows[c], 16, 2 * rows[c]);
    }
    ctx.fillStyle = css(k.DIM);
    ctx.fillRect(0, line, 640, 4);
    for (let Y = 3; Y < REF; Y += 2) {
      const up = Math.trunc((Y * SKY) / REF);
      for (let c = 0; c < 40;) {
        if (rows[c] <= up) { c++; continue; }
        let e = c;
        while (e < 40 && rows[e] > up) e++;
        ctx.fillRect(c * 16, line + 2 * Y, (e - c) * 16, 2);
        c = e;
      }
    }
  },

  // Faders: sixteen rails across the panel, a knob riding each at its band's level; the lit part and the held
  // peak's tick DIM, the rail LINE, the knob INK
  faders(ctx, s, k) {
    const n = Math.min(16, s.n), top = 150, bot = 424, x0 = 76, x1 = 564;
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
      const lv = Math.min(1, Math.max(0, s.levels[i] / TOP)), pk = Math.min(1, Math.max(0, s.holds[i] / TOP));
      const y = bot + (top + 6 - bot) * lv, py = bot + (top + 6 - bot) * pk;
      ctx.fillStyle = css(k.LINE);
      ctx.fillRect(x - 1.5, top, 3, bot - top);
      ctx.fillStyle = css(k.DIM);
      ctx.fillRect(x - 1.5, y, 3, bot - y);
      if (py < y - 9) ctx.fillRect(x - 6, py - 1, 12, 2);
      ctx.fillStyle = css(k.INK);
      ctx.beginPath();
      rrPath(ctx, x - 12, y - 6, x + 12, y + 6, 6);
      ctx.fill();
    }
  },

  // Ribbon: the 48 bands as one smooth line (ACCENT, a soft glow round it), a fade under it to the base, a slow line
  // behind (DIM) and three level rules and the base (BUTTON)
  ribbon(ctx, s, k, g, cache) {
    const n = s.n, base = H * 0.88, top = H * 0.72;
    ctx.fillStyle = css(k.BUTTON);
    for (let i = 0; i < 3; i++) ctx.fillRect(0, Math.round(base - (top * (i + 1)) / 3), 640, 2);
    ctx.fillRect(0, Math.round(base), 640, 2);
    for (let i = 0; i < n; i++) {
      const x = (i * 640) / (n - 1);
      P[2 * i] = Q[2 * i] = x;
      P[2 * i + 1] = base - (s.levels[i] / TOP) * top;
      Q[2 * i + 1] = base - (s.slow[i] / TOP) * top * 1.25;
    }
    if (!cache.fade) {
      cache.fade = ctx.createLinearGradient(0, base - top, 0, base);
      cache.fade.addColorStop(0, css(k.ACCENT, 0.34));
      cache.fade.addColorStop(1, css(k.ACCENT, 0));
    }
    ctx.beginPath();
    curvePath(ctx, P, n);
    ctx.lineTo(640, base);
    ctx.lineTo(0, base);
    ctx.closePath();
    ctx.fillStyle = cache.fade;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    curvePath(ctx, Q, n);
    ctx.strokeStyle = css(k.DIM, 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    curvePath(ctx, P, n);
    ctx.strokeStyle = css(k.ACCENT, 0.07);
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.strokeStyle = css(k.ACCENT, 0.14);
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = css(k.ACCENT);
    ctx.lineWidth = 3.5;
    ctx.stroke();
  },

  // Grid: a floor in perspective, the front ridge now (bass in the middle) and one a tenth of a second older each
  // row back, rolling to the horizon and fading (ACCENT); each ridge hides what's behind it; the floor's lines BUTTON
  grid(ctx, s, k, g) {
    const cx = 320, hy = H * 0.2, yb = H * 0.95, NW = 640 * 0.74, amp = H * 0.5;
    const sc = (d) => 1 / (1 + d * 2.8);
    const fy = (d) => hy + (yb - hy) * sc(d);
    ctx.strokeStyle = css(k.BUTTON);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      const u = i / 4;
      ctx.moveTo(cx + u * NW * 1.4, hy + (yb - hy) * 1.4);
      ctx.lineTo(cx + u * NW * sc(1), fy(1));
    }
    ctx.stroke();
    ctx.fillStyle = css(k.BUTTON);
    ctx.fillRect(0, fy(1) - 1, 640, 2);
    const R = GRID_ROWS - 1, frac = s.phase;
    ctx.lineJoin = 'round';
    for (let j = s.gridCount; j >= 0; j--) {
      const d = j ? (j - 1 + frac) / R : 0;
      if (d >= 1) continue;
      const a = j ? s.gridRows[(s.gridHead - (j - 1) + GRID_ROWS) % GRID_ROWS] : null;
      const kk = sc(d), by = fy(d);
      const stp = d > 0.45 ? 2 : 1;
      let np = 0;
      for (let i = -16; i <= 16; i += stp) {
        const b = Math.abs(i);
        const v = a ? a[b] : b < s.n ? s.levels[b] / TOP : 0;
        P[2 * np] = cx + (i / 16) * NW * kk;
        P[2 * np + 1] = by - v * amp * kk;
        np++;
      }
      let p;
      if (j === 0) p = smooth(P, np, pts);
      else { pts.length = 0; for (let i = 0; i < 2 * np; i++) pts.push(P[i]); p = pts; }
      // what hides the rows behind: the ridge filled down to the next row's foot, in the ground's own paint
      const hide = Math.min(by, fy(Math.min(1, (j + frac) / R)) + 1);
      ctx.beginPath();
      polyPath(ctx, p);
      for (let i = p.length - 2; i >= 0; i -= 2) ctx.lineTo(p[i], Math.max(p[i + 1], hide));
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      polyPath(ctx, p);
      ctx.strokeStyle = css(k.ACCENT, Math.pow(1 - d, 1.4));
      ctx.lineWidth = j ? 1 + 1.2 * kk : 3;
      ctx.stroke();
    }
  },

  // Starfield: 160 stars streaming out of the middle, faster as the song is louder, each a streak from where it was
  // to where it is (ACCENT; one in six TEXT, wider), over a glow at the centre (BUTTON) that swells with it
  starfield(ctx, s, k) {
    const cx = 320, cy = 240, f = 640 * 0.3;
    ctx.fillStyle = css(k.BUTTON, 0.9);
    disc(ctx, cx, cy, 16 + 34 * s.loudShown);
    ctx.lineCap = 'round';
    const acc = css(k.ACCENT), txt = css(k.TEXT);
    for (let i = 0; i < STARS; i++) {
      const p = s.stars[i];
      const hot = i % 6 === 0;
      const z0 = p.z + s.starV * 2.2, near = 1 - p.z;
      const alpha = Math.min(1, Math.max(0, 0.15 + near * 1.1)) * Math.min(1, Math.max(0, (1 - p.z) * 8));
      const w = 1 + near * (hot ? 4 : 3);
      const ax = cx + (p.x / z0) * f, ay = cy + (p.y / z0) * f, bx = cx + (p.x / p.z) * f, by = cy + (p.y / p.z) * f;
      if ((ax < -20 && bx < -20) || (ax > 660 && bx > 660) || (ay < -20 && by < -20) || (ay > 500 && by > 500)) continue;
      ctx.globalAlpha = alpha;
      const dx = bx - ax, dy = by - ay;
      if (dx * dx + dy * dy < w * w * 0.25) {
        ctx.fillStyle = hot ? txt : acc;
        disc(ctx, bx, by, w / 2);
        continue;
      }
      ctx.strokeStyle = hot ? txt : acc;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
  },

  // Helix: two strands of beads twisting round each other, bass at the left: a bead swells with its band, the
  // twist turns faster as the song is louder; the front strand ACCENT, the other DIM, rungs between them BUTTON
  helix(ctx, s, k) {
    const n = s.n, cy = H / 2 + 10, A = H * 0.26 * (0.8 + 0.2 * s.loudShown);
    ctx.fillStyle = css(k.BUTTON);
    for (let i = 0; i < n; i++) {
      const px = ((i + 0.5) / n) * 640;
      const phi = (i / n) * Math.PI * 3.2 - s.phase;
      P[2 * i] = Math.sin(phi);
      P[2 * i + 1] = Math.cos(phi);
      const e = A * Math.abs(P[2 * i]);
      ctx.fillRect(px - 1, cy - e, 2, 2 * e);
    }
    const acc = css(k.ACCENT), dim = css(k.DIM);
    for (let front = 0; front < 2; front++)
      for (let i = 0; i < n; i++)
        for (let sgn = 1; sgn >= -1; sgn -= 2) {
          const d = P[2 * i + 1] * sgn;
          if ((d >= 0) !== (front === 1)) continue;
          const v = s.levels[i] / TOP;
          ctx.globalAlpha = 0.6 + 0.4 * (d * 0.5 + 0.5);
          ctx.fillStyle = sgn > 0 ? acc : dim;
          disc(ctx, ((i + 0.5) / n) * 640, cy + A * P[2 * i] * sgn, (2.5 + 9 * v) * (0.7 + 0.3 * d));
        }
    ctx.globalAlpha = 1;
  },

  // Lanterns: a string of seven paper lanterns, each lit by its band; the beat nudges the string and they swing and
  // settle. Unlit paper BUTTON, lit INK, a halo behind a bright one, caps and tassels DIM, the string LINE
  lanterns(ctx, s, k) {
    const n = Math.min(7, s.n), sy = 128, sag = 40, w = 58, h = 76;
    const SY = (x) => sy + sag * (1 - Math.pow((x - 320) / 320, 2));
    ctx.strokeStyle = css(k.LINE);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= 640; x += 16) (x ? ctx.lineTo(x, SY(x)) : ctx.moveTo(x, SY(x)));
    ctx.stroke();
    const at = (i) => 320 + (i - (n - 1) / 2) * 84;
    const halo = css(mixF(k.BG, k.INK, 0.1)), dim = css(k.DIM);
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < n; i++) {
        const x = at(i), y = SY(x), th = i % 2 ? 86 : 22, v = Math.min(1, Math.max(0, s.lnLv[i]));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(s.lnA[i] * 0.22);
        if (!pass) {
          if (v > 0.3) {
            ctx.fillStyle = halo;
            disc(ctx, 0, th + 7 + h / 2, w * 0.62 + (v - 0.3) * w * 0.55);
          }
          ctx.restore();
          continue;
        }
        ctx.fillStyle = dim;
        ctx.fillRect(-1, 0, 2, th);
        ctx.fillRect(-w * 0.21, th, w * 0.42, 7);
        ctx.fillStyle = css(mixF(k.BUTTON, k.INK, Math.pow(v, 0.8)));
        ctx.beginPath();
        rrPath(ctx, -w / 2, th + 7, w / 2, th + 7 + h, w * 0.42);
        ctx.fill();
        ctx.fillStyle = dim;
        ctx.fillRect(-w * 0.21, th + 7 + h, w * 0.42, 7);
        ctx.fillRect(-1, th + 14 + h, 2, 14);
        ctx.restore();
      }
  },

  // Dance line: twelve dancers, one a band, bass at the left: each jumps as high as its band is loud and throws its
  // arms up, the line swaying in time. ACCENT dancers, DIM floor tiles, BUTTON floor and shadows
  'dance-line'(ctx, s, k) {
    const n = 12, S = 1.1, floor = H * 0.84, gap = (640 - 56) / n;
    ctx.fillStyle = css(k.BUTTON);
    ctx.fillRect(0, floor + 3, 640, 4);
    const acc = css(k.ACCENT);
    ctx.lineCap = 'round';
    for (let i = 0; i < n && i < s.n; i++) {
      const v = s.levels[i] / TOP, px0 = 28 + (i + 0.5) * gap, sway = Math.sin(s.phase + i * 0.55);
      ctx.fillStyle = css(k.DIM, 0.25 + 0.75 * v);
      ctx.beginPath();
      rrPath(ctx, px0 - gap / 2 + 4, floor + 12, px0 + gap / 2 - 4, floor + 19 + v * 10, 3);
      ctx.fill();
      ctx.fillStyle = css(k.BUTTON);
      ctx.beginPath();
      ctx.ellipse(px0, floor + 3, (20 - 9 * v) * S, 4 * S, 0, 0, Math.PI * 2);
      ctx.fill();
      const px = px0 + sway * 7 * S, fy = floor - v * H * 0.34, hip = fy - 36 * S, sh = fy - 70 * S;
      ctx.strokeStyle = acc;
      ctx.fillStyle = acc;
      ctx.lineWidth = Math.max(3, 5.5 * S);
      ctx.beginPath();
      ctx.moveTo(px, hip);
      ctx.lineTo(px + sway * 3 * S, sh);
      for (let sg = -1; sg <= 1; sg += 2) {
        ctx.moveTo(px, hip);
        ctx.lineTo(px + sg * (7 + 13 * v) * S, fy);
        const a = 1 - 2.3 * Math.min(1, Math.max(0, v * 1.3)) + sg * 0.35 * sway, sx = px + sway * 3 * S;
        ctx.moveTo(sx, sh + 5 * S);
        ctx.lineTo(sx + sg * Math.cos(a) * 30 * S, sh + 5 * S + Math.sin(a) * 30 * S);
      }
      ctx.stroke();
      disc(ctx, px + sway * 4 * S, sh - 17 * S, 11.5 * S);
    }
    ctx.lineCap = 'butt';
  },
};
const horizonRows = new Int32Array(40);

// the song's lines the top panel shows over the visualizer (as in the captures): title, artist, album
function drawLines(ctx, k) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = k.light ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = k.light ? 0 : 1;
  ctx.fillStyle = css(k.TEXT);
  ctx.font = '600 23px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Neon Highway', 26, 44);
  ctx.fillStyle = css(k.TEXT, 0.88);
  ctx.font = '400 15px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('The Lantern Club', 26, 73);
  ctx.fillStyle = css(k.DIM);
  ctx.font = '400 11.5px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Night Drive', 26, 94);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The renderer: one style at a time into a 640x480 context
// ---------------------------------------------------------------------------
const START_T = 4; // the song's clock at a style's start (a beat in, the full groove)
const WARM_UP = 1.5; // seconds simulated before a style's first frame (it never starts empty)

export function createVizRenderer(ctx, { lines = true } = {}) {
  let id = null, s = null, k = null, ground = null, cache = {}, t = START_T;

  function advance(dt) {
    t += dt;
    listen(s, t);
    step(s, dt);
  }

  function setStyle(next) {
    next = STYLES[next] ? next : 'ribbon';
    if (next === id) return;
    id = next;
    s = newState(id);
    k = inks(THEME);
    const [a, b] = GROUND;
    ground = ctx.createLinearGradient(0, 0, W, 0);
    ground.addColorStop(0, css(rgb(a)));
    ground.addColorStop(1, css(rgb(b)));
    cache = {};
    t = START_T;
    for (let i = 0; i < WARM_UP * 30; i++) advance(1 / 30);
  }

  function draw() {
    ctx.save();
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, W, H);
    DRAW[id](ctx, s, k, ground, cache);
    if (lines) drawLines(ctx, k);
    ctx.restore();
  }

  return {
    setStyle,
    get style() { return id; },
    // a frame dt seconds on from the last
    render(dt) {
      if (!id) setStyle('ribbon');
      advance(Math.min(0.1, Math.max(0, dt)));
      draw();
    },
    // one still frame (reduced motion; a poster): the style as it stands
    still() {
      if (!id) setStyle('ribbon');
      draw();
    },
    // jump the song's clock to `seconds` from the style's start (checks, a contact sheet)
    seek(seconds) {
      const cur = id || 'ribbon';
      id = null;
      setStyle(cur);
      const steps = Math.round(seconds * 30);
      for (let i = 0; i < steps; i++) advance(1 / 30);
      draw();
    },
  };
}
