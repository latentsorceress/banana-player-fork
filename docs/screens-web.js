// Live recreations of Banana Player's two panels (Console UI, Dark theme), drawn into 640x480 canvases for the
// handheld's screen textures. Layout and colours follow the app's own tables (src/kitlayout.*, src/theme.cpp's
// "dark" line, src/ui_glyphs.h); each chapter is a short loop of what a person does on that screen.
//
//   import { createScreens } from './screens-web.js';
//   const screens = createScreens();           // { ready, chapters, chapter(id) }
//   await screens.ready;                       // fonts and pictures loaded
//   const ch = screens.chapter('movies');      // { drawTop(ctx, t), drawBottom(ctx, t), loop, topIsVisualizer }
//   ch.drawTop(topCtx, t); ch.drawBottom(bottomCtx, t);   // t in seconds; every scene loops seamlessly
//
// The music chapter's top panel is the visualizer (viz-web.js): its `topIsVisualizer` is true and its drawTop only
// draws a still fallback (the song's art and title). Pictures: the Big Buck Bunny frame (c) Blender Foundation,
// CC BY 3.0 (peach.blender.org); the manga page was made for Banana Player; album covers are generated here.

const W = 640;
const H = 480;
const BASE = new URL('./assets/screens/', import.meta.url).href;

// ---------------------------------------------------------------------------
// Theme: src/theme.cpp, "dark"
// ---------------------------------------------------------------------------
const C = {
  BG: '#0B0B0D',
  SURFACE: '#17171A',
  BUTTON: '#2A2A2F',
  PRESSED: '#424249',
  TRACK: '#222226',
  RULE: '#2E2E34',
  TEXT: '#C2C4CA',
  DIM: '#8A8C94',
  DIM_ON: '#A6A8B0',
  ACCENT: '#E8E4DA',
  ON_ACCENT: '#0B0B0D',
};
// a box's edge: its fill 40% towards the text (EDGE_MIX); its lip: the fill 30% darker
function hexRgb(h) {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function rgbHex(c) {
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
function mixHex(a, b, pct) {
  const x = hexRgb(a), y = hexRgb(b);
  return rgbHex(x.map((v, i) => v + (y[i] - v) * pct / 100));
}
const edgeOf = (c) => mixHex(c, C.TEXT, 40);
const lipOf = (c) => rgbHex(hexRgb(c).map((v) => v * 0.7));

// ---------------------------------------------------------------------------
// Drawing helpers (640x480 units, whole pixels)
// ---------------------------------------------------------------------------
const PIX = 'BPPixel';
const INTER = 'BPInter';
const INTER_B = 'BPInterBold';

function canvas(w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rr(ctx, x, y, w, h, r, fresh = true) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (fresh) ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRound(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
}
// Kit::ring: a 2-unit outline inside the box, its corners following the fill's
function ring(ctx, x, y, w, h, r, color, t = 2) {
  ctx.fillStyle = color;
  rr(ctx, x, y, w, h, r);
  rr(ctx, x + t, y + t, w - 2 * t, h - 2 * t, Math.max(0, r - t), false);
  ctx.fill('evenodd');
}

// text: drawTextMid's way, centred on cy by the font's own box; align 0 left, 1 right, 2 centre; maxW ellipsizes
const metricCache = new Map();
function fontOf(size, family) {
  return `${size}px ${family}`;
}
function baselineFor(ctx, font) {
  let m = metricCache.get(font);
  if (!m) {
    ctx.font = font;
    const t = ctx.measureText('Hg');
    const a = t.fontBoundingBoxAscent ?? t.actualBoundingBoxAscent;
    const d = t.fontBoundingBoxDescent ?? t.actualBoundingBoxDescent;
    m = { a, d };
    metricCache.set(font, m);
  }
  return m;
}
function text(ctx, s, size, color, x, cy, align = 0, maxW = 0, family = PIX, spacing = 0) {
  const font = fontOf(size, family);
  ctx.font = font;
  ctx.fillStyle = color;
  if (spacing) ctx.letterSpacing = `${spacing}px`;
  if (maxW > 0 && ctx.measureText(s).width > maxW) {
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    s += '…';
  }
  const m = baselineFor(ctx, font);
  const y = Math.round(cy - (m.a + m.d) / 2 + m.a);
  ctx.textAlign = align === 1 ? 'right' : align === 2 ? 'center' : 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, Math.round(x), y);
  const w = ctx.measureText(s).width;
  if (spacing) ctx.letterSpacing = '0px';
  return w;
}
function textW(ctx, s, size, family = PIX, spacing = 0) {
  ctx.font = fontOf(size, family);
  if (spacing) ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(s).width;
  if (spacing) ctx.letterSpacing = '0px';
  return w;
}
// small capitals (F_I11B with caps): the label over a value
const caps = (ctx, s, color, x, cy, align = 0) => text(ctx, s.toUpperCase(), 10, color, x, cy, align, 0, PIX, 1);

// glyphs: rows of cells from src/ui_glyphs.h, cached per name, cell and colour
const glyphCache = new Map();
function glyphImg(name, cell, color) {
  const key = name + '|' + cell + '|' + color;
  let c = glyphCache.get(key);
  if (c) return c;
  const rows = GLYPHS[name];
  const gw = rows[0].length, gh = rows.length;
  c = canvas(gw * cell, gh * cell);
  const g = c.getContext('2d');
  g.fillStyle = color;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') g.fillRect(x * cell, y * cell, cell, cell);
  });
  glyphCache.set(key, c);
  return c;
}
const glyphW = (name, cell) => GLYPHS[name][0].length * cell;
const glyphH = (name, cell) => GLYPHS[name].length * cell;
function glyph(ctx, name, x, y, cell, color) {
  ctx.drawImage(glyphImg(name, cell, color), Math.round(x), Math.round(y));
}
function glyphMid(ctx, name, cx, cy, cell, color) {
  glyph(ctx, name, Math.round(cx - glyphW(name, cell) / 2), Math.round(cy - glyphH(name, cell) / 2), cell, color);
}

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
const easeInOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// which step of a timeline t falls in: steps [{at, ...}] sorted, the loop's length
function stepAt(steps, t) {
  let i = 0;
  while (i + 1 < steps.length && t >= steps[i + 1].at) i++;
  return i;
}

// a cache of whole-panel layers by key (a state of a page): each drawn once, then one drawImage a frame
function layerCache(draw) {
  const m = new Map();
  return (key, ...args) => {
    let c = m.get(key);
    if (!c) {
      c = canvas();
      draw(c.getContext('2d'), ...args);
      m.set(key, c);
    }
    return c;
  };
}

// ---------------------------------------------------------------------------
// The kit's pieces
// ---------------------------------------------------------------------------

// the hint bar along the foot: key caps and their words, centred (HINTS_H 30)
function capW(ctx, k) {
  if (k.startsWith('g:')) return 18;
  return Math.max(18, Math.ceil(textW(ctx, k, 12)) + 10);
}
function cap(ctx, k, x, cy, fill = C.BUTTON, ink = C.DIM_ON) {
  const w = capW(ctx, k);
  fillRound(ctx, x, cy - 9, w, 18, 5, fill);
  if (k.startsWith('g:')) glyphMid(ctx, k.slice(2), x + w / 2, cy, 1, ink);
  else text(ctx, k, 12, ink, x + w / 2, cy, 2);
  return w;
}
function hints(ctx, items) {
  const cy = 465;
  let total = 0;
  const widths = items.map(([keys, label]) => {
    const kw = keys.reduce((a, k) => a + capW(ctx, k), 0) + (keys.length - 1) * 4;
    const w = kw + 6 + textW(ctx, label, 12.5);
    total += w;
    return w;
  });
  total += (items.length - 1) * 16;
  let x = Math.round((W - total) / 2);
  items.forEach(([keys, label], i) => {
    let kx = x;
    keys.forEach((k) => { kx += cap(ctx, k, kx, cy) + 4; });
    text(ctx, label, 12.5, C.DIM, kx + 2, cy);
    x += widths[i] + 16;
  });
}

// the header: a page's (grid key, title, its note) or the menu's (brand mark, name); the clock and More at the right
function shellHead(ctx, { title, sub = '', brand = false, back = false, crumb = '', count = '' }) {
  if (brand) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(IMG.logo, 16, 12, 30, 30);
    text(ctx, title, 24, C.TEXT, 58, 21);
  } else if (back) {
    glyph(ctx, 'BACK', 28, 14, 3, C.TEXT);
    glyph(ctx, 'CARD', 78, 18, 2, C.DIM);
    text(ctx, crumb, 12.5, C.DIM, 102, 27, 0, 360);
  } else {
    glyph(ctx, 'GRID', 28, 18, 2, C.TEXT);
    text(ctx, title, 24, C.TEXT, 76, sub ? 20 : 27);
    if (sub) text(ctx, sub, 12.5, C.DIM, 76, 39, 0, 420);
  }
  if (count) text(ctx, count, 12.5, C.DIM, 512, 27, 1);
  text(ctx, CLOCK, 16, C.TEXT, 575, 27, 1);
  glyph(ctx, 'MORE', 591, 24, 2, C.TEXT);
}
const CLOCK = '15:21';

// a key (Classic: keys stay Classic in every style): fill, a 2-unit edge, a 3-unit lip under it
function key(ctx, x, y, w, h, { primary = false, off = false } = {}) {
  if (primary) {
    fillRound(ctx, x, y, w, h, 10, lipOf(C.ACCENT));
    fillRound(ctx, x, y, w, h - 3, 10, C.ACCENT);
    return;
  }
  const fill = C.BUTTON;
  fillRound(ctx, x, y, w, h, 10, off ? mixHex(C.BG, edgeOf(fill), 45) : edgeOf(fill));
  fillRound(ctx, x + 2, y + 2, w - 4, h - 4, 8, lipOf(fill));
  fillRound(ctx, x + 2, y + 2, w - 4, h - 7, 8, off ? mixHex(C.BG, fill, 45) : fill);
}
// a key cap drawn inside a key (the button's name in its outline)
function outlineCap(ctx, k, x, cy, color, size = 18) {
  const w = Math.max(size, Math.ceil(textW(ctx, k, 12)) + 8);
  ring(ctx, x, cy - size / 2, w, size, 5, color);
  text(ctx, k, 12, color, x + w / 2, cy, 2);
  return w;
}

// the progress bar: the 14-tall track, the played part, the grip; chapter marks cut the track
function progress(ctx, x, y, w, frac, marks = []) {
  fillRound(ctx, x, y, w, 14, 7, C.TRACK);
  const px = x + Math.round(w * frac);
  ctx.save();
  rr(ctx, x, y, w, 14, 7);
  ctx.clip();
  ctx.fillStyle = C.ACCENT;
  ctx.fillRect(x, y, px - x, 14);
  ctx.fillStyle = C.BG;
  marks.forEach((m) => ctx.fillRect(Math.round(x + w * m) - 1, y, 3, 14));
  ctx.restore();
  fillRound(ctx, px - 6, y - 7, 12, 28, 4, C.BG);
  fillRound(ctx, px - 4, y - 5, 8, 24, 3, C.ACCENT);
}

// a preview pane (the top panel with nothing playing): the brand, then a column of label, title, text, rows, keys
function paneBrand(ctx) {
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(IMG.logo, 20, 16, 22, 22);
  text(ctx, 'Banana Player', 14, C.TEXT, 50, 27);
}
function wrap(ctx, s, size, maxW, family = PIX) {
  ctx.font = fontOf(size, family);
  const words = s.split(' ');
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  });
  if (line) lines.push(line);
  return lines;
}
function pane(ctx, { label, title, sub = '', textLines = '', rows = [], keys = [], cover = null }) {
  ctx.fillStyle = C.BG;
  ctx.fillRect(0, 0, W, H);
  paneBrand(ctx);
  const x = cover ? 262 : 44;
  const cw = cover ? W - 44 - 262 : W - 88;
  if (cover) {
    ctx.save();
    rr(ctx, 36, 66, 196, 196, 12);
    ctx.clip();
    ctx.drawImage(cover, 36, 66, 196, 196);
    ctx.restore();
    ring(ctx, 36, 66, 196, 196, 12, edgeOf(C.SURFACE));
  }
  caps(ctx, label, C.DIM, x, 81);
  text(ctx, title, 28, C.TEXT, x, 113, 0, cw);
  let y = 144;
  if (sub) {
    text(ctx, sub, 14, C.DIM, x, y, 0, cw);
    y += 24;
  }
  if (textLines) {
    wrap(ctx, textLines, 14, cw).forEach((l) => {
      text(ctx, l, 14, C.DIM, x, y);
      y += 21;
    });
  }
  if (rows.length) y += 16;
  rows.forEach(([k, v]) => {
    text(ctx, k, 14, C.DIM, x, y);
    text(ctx, v, 14, C.TEXT, x + 55, y, 0, cw - 55);
    y += 24;
  });
  y += 18;
  let kx = x;
  keys.forEach(([k, l]) => {
    kx += outlineCap(ctx, k, kx, y, C.TEXT, 19) + 6;
    kx += text(ctx, l, 12.5, C.DIM, kx, y) + 16;
  });
}

// ---------------------------------------------------------------------------
// Pictures: loaded files and generated covers
// ---------------------------------------------------------------------------
const IMG = {};
function loadImage(name) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = BASE + name;
  });
}

// album covers: soft gradients in blues and darks, each with a quiet shape of its own (no real art)
const COVER_PALETTES = [
  ['#24508f', '#0b1a36'], ['#0f6a74', '#06202a'], ['#36456a', '#111522'], ['#13739a', '#08243a'],
  ['#2333a8', '#0a0f3a'], ['#5a35a6', '#1a0d3a'], ['#1d5f8a', '#0a1828'], ['#2e3f9e', '#0c1030'],
  ['#0e5470', '#041820'], ['#3a5a8c', '#10182c'], ['#4a2f8a', '#120a2a'], ['#145a6e', '#06161c'],
  ['#28407a', '#0a1022'], ['#1b6e8e', '#071e2c'], ['#3c3c8c', '#0e0e2a'],
];
const coverCache = new Map();
function cover(i, size = 196) {
  const key = i + '|' + size;
  let c = coverCache.get(key);
  if (c) return c;
  c = canvas(size, size);
  const g = c.getContext('2d');
  const [a, b] = COVER_PALETTES[i % COVER_PALETTES.length];
  const s = size;
  const r = g.createRadialGradient(s * 0.42, s * 0.38, s * 0.05, s * 0.5, s * 0.5, s * 0.78);
  r.addColorStop(0, a);
  r.addColorStop(1, b);
  g.fillStyle = r;
  g.fillRect(0, 0, s, s);
  g.globalAlpha = 0.16;
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = Math.max(1, s / 90);
  switch (i % 5) {
    case 0: // horizon lines
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.moveTo(0, s * (0.62 + k * 0.06));
        g.lineTo(s, s * (0.62 + k * 0.06));
        g.stroke();
      }
      g.beginPath();
      g.arc(s * 0.5, s * 0.62, s * 0.18, Math.PI, 0);
      g.fill();
      break;
    case 1: // rings
      for (let k = 1; k < 5; k++) {
        g.beginPath();
        g.arc(s * 0.64, s * 0.4, s * 0.08 * k, 0, Math.PI * 2);
        g.stroke();
      }
      break;
    case 2: // a moon
      g.beginPath();
      g.arc(s * 0.68, s * 0.3, s * 0.12, 0, Math.PI * 2);
      g.fill();
      break;
    case 3: // diagonals
      for (let k = -4; k < 8; k++) {
        g.beginPath();
        g.moveTo(k * s * 0.14, s);
        g.lineTo(k * s * 0.14 + s * 0.5, 0);
        g.stroke();
      }
      break;
    default: // a grid of dots
      for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
        g.beginPath();
        g.arc(s * (0.18 + x * 0.13), s * (0.18 + y * 0.13), s * 0.018, 0, Math.PI * 2);
        g.fill();
      }
  }
  g.globalAlpha = 1;
  const v = g.createRadialGradient(s / 2, s / 2, s * 0.35, s / 2, s / 2, s * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = v;
  g.fillRect(0, 0, s, s);
  coverCache.set(key, c);
  return c;
}

const ALBUMS = [
  ['Low Tide', 'Coral Sea', 3], ['Green Hours', 'Mint Orchard', 4], ['Dust Road', 'Old Cartwheel', 3],
  ['Paper Boats', 'Paper Boats', 5], ['Night Drive', 'The Lantern Club', 4], ['Soft Signals', 'Velvet Static', 3],
  ['Blue Hour', 'Harbor Lights', 6], ['Slow Orbit', 'Moon Garden', 4], ['Glass Lake', 'Tidal', 5],
  ['Northern Kites', 'Polar Kites', 3], ['Afterglow', 'Neon Fields', 4], ['Still Rivers', 'Deep Water', 6],
  ['Static Bloom', 'Velvet Static', 4], ['Quiet Rooms', 'Paper Lanterns', 3], ['Midnight Ferry', 'Harbor Lights', 5],
];
const SONG_COVER = 4; // Night Drive

// ---------------------------------------------------------------------------
// Home (hero, controls): the main menu, the focus walking the tiles; the top is its Preview pane
// ---------------------------------------------------------------------------
const MENU = [
  ['Recent', 'CLOCK', '4 played', 'Everything you played, newest first: videos, songs and books.'],
  ['Files', 'FOLDER', '2 places', 'Your cards and your network shares, folder by folder.'],
  ['Music', 'NOTE', '19 songs · 1 list', 'Every song on your cards, by album and by artist, and your playlists.'],
  ['Videos', 'FILM', '3 videos', 'Every video on your cards, the unfinished ones first.'],
  ['Books', 'BOOK', '2 books', 'Books, comics and documents on your cards.'],
  ['Extensions', 'BLOCKS', 'Manga on', 'What you add to Banana Player. Nothing of one runs until you turn it on.'],
  ['Settings', 'GEAR', 'Theme: Dark', 'Playback, subtitles, the screens, the theme and the rest.'],
  ['About', 'INFO', 'Version 0.9.10', 'The version, updates, licences and where to get help.'],
];
const SONG = { title: 'Neon Highway', artist: 'The Lantern Club', album: 'Night Drive', len: 204, start: 62 };
// tiles: lay::mainMenu (4 x 2 under the Continue card, 144/145 x 128, 10 apart)
const TILE_X = [16, 170, 325, 479];
const TILE_W = [144, 145, 144, 145];
const TILE_Y = [178, 316];

function menuTile(ctx, i, focused) {
  const [name, g, note] = MENU[i];
  const x = TILE_X[i % 4], y = TILE_Y[(i / 4) | 0], w = TILE_W[i % 4], h = 128;
  let foot = y + h;
  let ink = C.TEXT, noteInk = C.DIM, iconInk = C.ACCENT;
  if (focused) {
    fillRound(ctx, x, y, w, h, 12, lipOf(C.ACCENT));
    fillRound(ctx, x, y, w, h - 3, 12, C.ACCENT);
    ink = iconInk = C.ON_ACCENT;
    noteInk = mixHex(C.ACCENT, C.ON_ACCENT, 74);
    foot -= 3;
  } else fillRound(ctx, x, y, w, h, 12, C.BUTTON);
  glyph(ctx, g, x + 14, y + 14, 3, iconInk);
  text(ctx, note, 12.5, noteInk, x + 14, foot - 21, 0, w - 28);
  text(ctx, name, 20, ink, x + 14, foot - 45, 0, w - 28);
}

function continueCardBase(ctx, focused) {
  const x = 16, y = 60, w = 608, h = 108;
  fillRound(ctx, x, y, w, h, 12, C.BUTTON);
  if (focused) ring(ctx, x, y, w, h, 12, C.ACCENT);
  // the picture: the song's art, its play mark over the middle
  ctx.save();
  rr(ctx, x + 12, y + 12, 84, 84, 10);
  ctx.clip();
  ctx.drawImage(cover(SONG_COVER, 84), x + 12, y + 12);
  ctx.restore();
  fillRound(ctx, x + 12 + 42 - 17, y + 12 + 42 - 17, 34, 34, 17, C.BG);
  glyphMid(ctx, 'PAUSE', x + 54, y + 54, 2, C.ACCENT);
  const tx = x + 12 + 84 + 14;
  const kx = x + w - 12 - 118;
  const tw = kx - 12 - tx;
  caps(ctx, 'Now playing', C.DIM, tx, y + 21);
  text(ctx, SONG.title, 24, C.TEXT, tx, y + 47, 0, tw);
  text(ctx, `${SONG.artist} · ${SONG.album}`, 12.5, C.DIM, tx, y + 71, 0, tw);
  key(ctx, kx, y + 28, 118, 52, { primary: true });
  text(ctx, 'Player', 16, C.ON_ACCENT, kx + 59, y + 28 + 25, 2);
  return { bar: { x: tx, y: y + 88, w: tw } };
}

function drawMenuBottom(ctx, focus) {
  ctx.fillStyle = C.BG;
  ctx.fillRect(0, 0, W, H);
  shellHead(ctx, { title: 'Banana Player', brand: true });
  continueCardBase(ctx, focus < 0);
  for (let i = 0; i < 8; i++) menuTile(ctx, i, i === focus);
  hints(ctx, focus < 0
    ? [[['A'], 'Player'], [['B'], 'Quit'], [['X'], 'More'], [['F'], 'Quick']]
    : [[['A'], 'Open'], [['B'], 'Quit'], [['X'], 'More'], [['F'], 'Quick']]);
}
function drawMenuTop(ctx, focus) {
  if (focus < 0) {
    pane(ctx, {
      label: 'Main menu', title: SONG.title, sub: `${SONG.artist} · ${SONG.album}`, cover: cover(SONG_COVER),
      rows: [['Song', '1 of 4']], keys: [['A', 'Player'], ['START', 'Main menu']],
    });
    return;
  }
  const [name, , note, sentence] = MENU[focus];
  pane(ctx, {
    label: 'Main menu', title: name, textLines: sentence, rows: [['Now', note]],
    keys: [['A', 'Open'], ['L2/R2', 'Sections'], ['F', 'Quick settings']],
  });
}

function homeScene() {
  // a person's walk: the Continue card, down to the tiles, across, down, back up (-1: the card)
  const walk = [-1, 0, 1, 2, 3, 7, 6, 5, 1, -1];
  const steps = [];
  let at = 0;
  walk.forEach((f, i) => {
    steps.push({ at, focus: f });
    at += i === 0 ? 3.2 : f === 2 ? 2.2 : 1.25;
  });
  const loop = 16;
  const bottomLayer = layerCache(drawMenuBottom);
  const topLayer = layerCache(drawMenuTop);
  const songT = (t) => SONG.start + t;
  return {
    loop,
    drawBottom(ctx, t) {
      t %= loop;
      const f = steps[stepAt(steps, t)].focus;
      ctx.drawImage(bottomLayer(f, f), 0, 0);
      // the card's bar runs with the song
      const tx = 16 + 12 + 84 + 14, tw = 16 + 608 - 12 - 118 - 12 - tx;
      fillRound(ctx, tx, 148, tw, 6, 3, C.TRACK);
      fillRound(ctx, tx, 148, Math.max(6, Math.round(tw * songT(t) / SONG.len)), 6, 3, C.ACCENT);
    },
    drawTop(ctx, t) {
      t %= loop;
      const i = stepAt(steps, t);
      const f = steps[i].focus;
      ctx.drawImage(topLayer(f, f), 0, 0);
    },
  };
}

// ---------------------------------------------------------------------------
// The player's bottom panel (movies, music)
// ---------------------------------------------------------------------------
function transport(ctx, playing) {
  const y = 188, h = 75;
  const keys = [
    [16, 99, 'PREV', 'Prev', 'L'], [124, 99, 'REW', '5 s', 'g:CAP_LEFT'], [232, 175, null, 'Pause', 'A'],
    [416, 99, 'FF', '10 s', 'g:CAP_RIGHT'], [524, 99, 'NEXT', 'Next', 'R'],
  ];
  keys.forEach(([x, w, g, label, k]) => {
    const primary = g === null;
    key(ctx, x, y, w, h, { primary });
    const ink = primary ? C.ON_ACCENT : C.TEXT;
    const cx = x + w / 2;
    if (primary) glyphMid(ctx, playing ? 'PAUSE_BIG' : 'PLAY_BIG', cx, y + 25, 2, ink);
    else glyphMid(ctx, g, cx, y + 25, 2, ink);
    const cy = primary ? y + 52 : y + 48;
    const lw = textW(ctx, label, 14);
    const kw = k.startsWith('g:') ? 18 : Math.max(18, Math.ceil(textW(ctx, k, 12)) + 8);
    let lx = Math.round(cx - (lw + 6 + kw) / 2);
    text(ctx, playing || !primary ? label : 'Play', 14, ink, lx, cy);
    lx += lw + 6;
    if (k.startsWith('g:')) {
      ring(ctx, lx, cy - 9, 18, 18, 5, ink);
      glyphMid(ctx, k.slice(2), lx + 9, cy, 1, ink);
    } else outlineCap(ctx, k, lx, cy, ink);
  });
}
function actions(ctx) {
  const y = 272, h = 56;
  [[16, 'HEART_O', 'Like', 'L3'], [170, 'PLUS', 'Playlist', ''], [324, 'CLOCK', 'Sleep', ''], [478, 'STOP', 'Stop', '']]
    .forEach(([x, g, label, k]) => {
      const w = 146;
      key(ctx, x, y, w, h);
      const gw = glyphW(g, 2);
      const lw = textW(ctx, label, 16);
      const kw = k ? Math.max(18, Math.ceil(textW(ctx, k, 12)) + 8) + 8 : 0;
      let lx = Math.round(x + w / 2 - (gw + 10 + lw + kw) / 2);
      glyphMid(ctx, g, lx + gw / 2, y + 26, 2, C.TEXT);
      lx += gw + 10;
      text(ctx, label, 16, C.TEXT, lx, y + 26);
      if (k) outlineCap(ctx, k, lx + lw + 8, y + 26, C.TEXT);
    });
}
function chips(ctx, list) {
  const y = 336, h = 52;
  list.forEach(([g, label, value], i) => {
    const x = 16 + i * 123;
    const w = 115;
    fillRound(ctx, x, y, w, h, 10, edgeOf(C.SURFACE));
    fillRound(ctx, x + 2, y + 2, w - 4, h - 4, 8, C.SURFACE);
    glyphMid(ctx, g, x + 17, y + 26, 2, C.TEXT);
    caps(ctx, label, C.DIM, x + 33, y + 17);
    text(ctx, value, 13, C.TEXT, x + 33, y + 35, 0, w - 38);
  });
}
const PLAYER_HINTS = [
  [['g:CAP_LEFT', 'g:CAP_RIGHT'], 'Seek'], [['g:CAP_UP', 'g:CAP_DOWN'], 'Volume'], [['X', 'SELECT'], 'More'],
  [['Y'], 'List'], [['B'], 'Back'],
];

// ---------------------------------------------------------------------------
// Movies: Big Buck Bunny playing; the top is the film with its subtitles and chapter cards
// ---------------------------------------------------------------------------
const FILM = {
  title: 'Big Buck Bunny (trailer).mkv', len: 33,
  chapters: [[0, 'Opening'], [4, 'The meadow'], [9, 'Big Buck'], [13, 'Three rodents'], [17, 'Payback'], [24, 'Credits']],
  subs: [[13.0, 15.6, 'Three rodents, one big plan.'], [16.3, 18.8, 'Not today, little ones.'],
    [19.4, 22.6, 'Big Buck has a plan of his own.']],
};
const chapterAt = (s) => {
  let i = 0;
  while (i + 1 < FILM.chapters.length && s >= FILM.chapters[i + 1][0]) i++;
  return i;
};

function drawFilmBottomBase(ctx) {
  ctx.fillStyle = C.BG;
  ctx.fillRect(0, 0, W, H);
  shellHead(ctx, { back: true, crumb: 'demo / Movies', count: '2 / 3' });
  text(ctx, FILM.title, 28, C.TEXT, 16, 75, 0, 500);
  glyph(ctx, 'PLAY', 547, 67, 2, C.TEXT);
  text(ctx, 'Playing', 16, C.TEXT, 571, 75);
  // the chapter line's keys (L2 R2 and the arrow)
  let x = 548;
  x += cap(ctx, 'L2', x, 112) + 4;
  cap(ctx, 'R2', x, 112);
  glyph(ctx, 'RIGHT', 612, 105, 2, C.DIM);
  transport(ctx, true);
  actions(ctx);
  chips(ctx, [['CC', 'Subtitles', 'English'], ['SPEAKER', 'Audio', 'English'], ['PICTURE', 'Picture', 'Fit'],
    ['SPEED', 'Speed', '1x'], ['LOOP', 'Repeat', 'Off']]);
  caps(ctx, 'Next', C.DIM, 28, 421);
  glyph(ctx, 'FILM', 68, 412, 2, C.TEXT);
  text(ctx, 'Meadow morning', 16, C.TEXT, 96, 421);
  text(ctx, '3 of 3', 12.5, C.DIM, 600, 421, 1);
  glyph(ctx, 'RIGHT', 608, 414, 2, C.DIM);
  hints(ctx, PLAYER_HINTS);
}

function filmScene(offset = 0) {
  const loop = 16;
  const from = 12;
  let base = null;
  const marks = FILM.chapters.slice(1).map(([s]) => s / FILM.len);
  const fs = (t) => from + ((t + offset) % loop);
  return {
    loop,
    drawBottom(ctx, t) {
      if (!base) {
        base = canvas();
        drawFilmBottomBase(base.getContext('2d'));
      }
      ctx.drawImage(base, 0, 0);
      const s = fs(t);
      const ci = chapterAt(s);
      glyph(ctx, 'CHAPTERS', 18, 104, 2, C.TEXT);
      text(ctx, `${ci + 1} / ${FILM.chapters.length}`, 14, C.TEXT, 46, 112);
      text(ctx, `·  ${FILM.chapters[ci][1]}`, 14, C.DIM, 46 + textW(ctx, `${ci + 1} / 6`, 14) + 6, 112);
      progress(ctx, 16, 138, 608, s / FILM.len, marks);
      text(ctx, mmss(s), 16, C.TEXT, 16, 170);
      text(ctx, `${mmss(FILM.len - s)} left`, 12.5, C.DIM, 320, 170, 2);
      text(ctx, mmss(FILM.len), 16, C.TEXT, 624, 170, 1);
    },
    drawTop(ctx, t) {
      const s = fs(t);
      const lt = (t + offset) % loop;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      // the frame, slowly drifting in (a held shot), within its letterbox
      const z = 1.02 + 0.06 * easeInOut(lt / loop < 0.5 ? lt / loop * 2 : 2 - lt / loop * 2);
      const pan = Math.sin((lt / loop) * Math.PI * 2) * 8;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 60, W, 360);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      const fw = W * z, fh = 360 * z;
      ctx.drawImage(IMG.bbb, (W - fw) / 2 + pan, 60 + (360 - fh) / 2, fw, fh);
      ctx.restore();
      // the subtitle in the bar under the picture (libass: Inter, white, a soft shadow)
      const sub = FILM.subs.find(([a, b]) => s >= a && s < b);
      if (sub) {
        const a = Math.min(1, (s - sub[0]) / 0.12, (sub[1] - s) / 0.12);
        ctx.globalAlpha = Math.max(0, a);
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1;
        text(ctx, sub[2], 25, '#FFFFFF', 320, 444, 2, 0, INTER);
        ctx.shadowColor = 'transparent';
        ctx.globalAlpha = 1;
      }
      // a new chapter's card, top left over the picture, for a moment
      const ci = chapterAt(s);
      const since = s - FILM.chapters[ci][0];
      if (since >= 0 && since < 2.6 && s - from > 0.3) {
        const a = Math.min(1, since / 0.2, (2.6 - since) / 0.3);
        ctx.globalAlpha = Math.max(0, a);
        const lab = `CHAPTER ${ci + 1} OF ${FILM.chapters.length}`;
        const name = FILM.chapters[ci][1];
        const w = Math.max(textW(ctx, name, 22, INTER_B), textW(ctx, lab, 11, INTER, 1)) + 36;
        fillRound(ctx, 20, 78, w, 64, 12, 'rgba(18,18,22,0.86)');
        text(ctx, lab, 11, '#8A8C94', 38, 98, 0, 0, INTER, 1);
        text(ctx, name, 22, '#E8E4DA', 38, 122, 0, 0, INTER_B);
        ctx.globalAlpha = 1;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Music: the song's player (the top is viz-web.js's visualizer)
// ---------------------------------------------------------------------------
function drawSongBottomBase(ctx) {
  ctx.fillStyle = C.BG;
  ctx.fillRect(0, 0, W, H);
  shellHead(ctx, { back: true, crumb: 'demo / Music / Night Drive', count: '1 / 4' });
  text(ctx, SONG.title, 28, C.TEXT, 16, 75, 0, 500);
  glyph(ctx, 'NOTE', 18, 102, 2, C.TEXT);
  const aw = text(ctx, SONG.artist, 14, C.TEXT, 43, 112);
  text(ctx, `·  ${SONG.album}`, 12.5, C.DIM, 43 + aw + 8, 112);
  transport(ctx, true);
  actions(ctx);
  chips(ctx, [['EQ', 'Equalizer', 'Off'], ['SPEAKER', 'Sound FX', 'None'], ['ARTVIZ', 'Display', 'Art + viz'],
    ['SPEED', 'Speed', '1x'], ['SHUFFLE', 'Shuffle', 'Off']]);
  caps(ctx, 'Next', C.DIM, 28, 421);
  glyph(ctx, 'NOTE', 68, 411, 2, C.TEXT);
  text(ctx, '02 Tail Lights', 16, C.TEXT, 96, 421);
  text(ctx, '3:51', 12.5, C.DIM, 530, 421, 1);
  glyph(ctx, 'RIGHT', 538, 414, 2, C.DIM);
  key(ctx, 568, 396, 56, 50);
  glyphMid(ctx, 'LOOP', 596, 419, 2, C.TEXT);
  hints(ctx, PLAYER_HINTS);
}

function musicScene() {
  const loop = 20;
  let base = null, topBase = null;
  const st = (t) => SONG.start + (t % loop);
  return {
    loop,
    topIsVisualizer: true,
    drawBottom(ctx, t) {
      if (!base) {
        base = canvas();
        drawSongBottomBase(base.getContext('2d'));
      }
      ctx.drawImage(base, 0, 0);
      // the playing mark breathes like the app's (Playing, its triangle)
      const s = st(t);
      glyph(ctx, 'PLAY', 547, 67, 2, C.TEXT);
      text(ctx, 'Playing', 16, C.TEXT, 571, 75);
      progress(ctx, 16, 138, 608, s / SONG.len);
      text(ctx, mmss(s), 16, C.TEXT, 16, 170);
      text(ctx, `${mmss(SONG.len - s)} left`, 12.5, C.DIM, 320, 170, 2);
      text(ctx, mmss(SONG.len), 16, C.TEXT, 624, 170, 1);
    },
    // a still stand-in for the visualizer: Art + viz's art and title, no bars
    drawTop(ctx) {
      if (!topBase) {
        topBase = canvas();
        const g = topBase.getContext('2d');
        g.fillStyle = C.BG;
        g.fillRect(0, 0, W, H);
        g.save();
        rr(g, 80, 24, 224, 224, 12);
        g.clip();
        g.drawImage(cover(SONG_COVER, 224), 80, 24);
        g.restore();
        text(g, SONG.title, 26, '#E8E4DA', 336, 92, 0, 280, INTER_B);
        text(g, SONG.artist, 17, '#C2C4CA', 336, 126, 0, 280, INTER);
        text(g, SONG.album, 14, '#8A8C94', 336, 152, 0, 280, INTER);
      }
      ctx.drawImage(topBase, 0, 0);
    },
  };
}

// ---------------------------------------------------------------------------
// Manga: a chapter on both panels, its title page then the page, the turn between, the end card
// ---------------------------------------------------------------------------
function drawTitlePage(ctx) {
  // a generated title page (white paper, screentone, the series' name), 640 x 960 across both panels
  ctx.fillStyle = '#f4f3ef';
  ctx.fillRect(0, 0, W, 960);
  ctx.fillStyle = '#111';
  ctx.fillRect(28, 28, W - 56, 960 - 56);
  ctx.fillStyle = '#f4f3ef';
  ctx.fillRect(34, 34, W - 68, 960 - 68);
  // screentone: dots growing towards the foot
  ctx.fillStyle = '#1a1a1a';
  for (let y = 420; y < 920; y += 9) {
    const r = Math.min(3.6, ((y - 420) / 500) * 3.6 + 0.3);
    for (let x = 40 + ((y / 9) % 2) * 4.5; x < W - 40; x += 9) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // a roof line and sun, in ink
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(500, 404, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(70, 560);
  ctx.quadraticCurveTo(320, 470, 570, 560);
  ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.fillRect(140, 560, 22, 200);
  ctx.fillRect(478, 560, 22, 200);
  ctx.fillRect(110, 600, 420, 14);
  text(ctx, 'TEMPLE', 74, '#111', 64, 120, 0, 0, INTER_B);
  text(ctx, 'ADVENTURE', 74, '#111', 64, 196, 0, 0, INTER_B);
  text(ctx, 'TOGETHER', 74, '#111', 64, 272, 0, 0, INTER_B);
  fillRound(ctx, 64, 330, 150, 40, 6, '#111');
  text(ctx, 'Chapter 1', 22, '#f4f3ef', 139, 350, 2, 0, INTER_B);
}

function mangaScene() {
  // Book mode: the handheld held sideways like an open book (the site's model is posed so), a page on each screen,
  // upright to the reader. Manga reads right to left: the first page on the right-hand screen (the bottom panel),
  // the next on the left (the top panel). Each page is drawn in its own 480x640 portrait frame, turned a quarter
  // onto the 640x480 panel
  const loop = 18;
  const PW = 480, PH = 640;
  // the spread opens (the left page slides in over the paper), the reader stays, the card says the chapter's done
  const OPEN = 1.2, TURN = 0.45, END_AT = 11, END_FOR = 5.5;
  let title = null;
  const titlePage = () => {
    if (!title) {
      title = canvas(W, 960);
      drawTitlePage(title.getContext('2d'));
    }
    return title;
  };
  const paper = '#f1efe8';
  // a page (640x960 source) fitted into the portrait frame, on paper
  const drawPage = (ctx, img, dx = 0) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, PW, PH);
    if (!img) return;
    const sc = Math.min(PW / img.width, PH / img.height);
    const w = img.width * sc, h = img.height * sc;
    ctx.fillStyle = paper;
    ctx.fillRect(dx + (PW - w) / 2, (PH - h) / 2, w, h);
    ctx.drawImage(img, dx + (PW - w) / 2, (PH - h) / 2, w, h);
  };
  const upright = (ctx) => ctx.setTransform(0, 1, -1, 0, W, 0); // page (x, y) -> panel (W - y, x)
  const draw = (ctx, t, half) => {
    t %= loop;
    ctx.save();
    upright(ctx);
    if (half === 1) {
      // the right-hand page: the chapter's title page
      drawPage(ctx, titlePage());
    } else {
      // the left-hand page: turned to at the start (it comes in from the left, manga's way), then read
      const k = t < OPEN ? 0 : t < OPEN + TURN ? easeInOut((t - OPEN) / TURN) : 1;
      if (k < 1) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, PW, PH);
        if (k > 0) drawPage(ctx, IMG.manga, Math.round((k - 1) * PW));
        if (k > 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(Math.round(k * PW) - 2, 0, 4, PH);
        }
      } else drawPage(ctx, IMG.manga);
      // the chapter's end: the card over the last page
      const e = t - END_AT;
      if (e >= 0 && e < END_FOR) {
        const a = Math.min(1, e / 0.25, (END_FOR - e) / 0.25);
        ctx.globalAlpha = Math.max(0, a);
        fillRound(ctx, PW / 2 - 127, PH - 150, 254, 110, 14, 'rgba(14,14,17,0.72)');
        text(ctx, 'Temple Adventure Together · 1 of 1', 11, '#8A8C94', PW / 2, PH - 126, 2);
        text(ctx, 'You’re caught up', 24, '#E8E4DA', PW / 2, PH - 95, 2);
        text(ctx, 'That was the last chapter.', 12.5, '#8A8C94', PW / 2, PH - 63, 2);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  };
  return {
    loop,
    drawTop: (ctx, t) => draw(ctx, t, 0),
    drawBottom: (ctx, t) => draw(ctx, t, 1),
  };
}

// ---------------------------------------------------------------------------
// Files: the storage cards, then a card's folders, the cursor walking down, a folder opened and left
// ---------------------------------------------------------------------------
const PLACES = [
  { name: 'Media', free: '182 GB free', used: '64 GB used of 246 GB', frac: 0.26 },
  { name: 'Music', free: '41 GB free', used: '18 GB used of 59 GB', frac: 0.31 },
];
const FOLDERS = {
  Media: [['FOLDER', 'Books', '2 items'], ['FOLDER', 'Manga', '1 item'], ['FOLDER', 'Movies', '3 items'],
    ['FOLDER', 'Music', '6 items'], ['FOLDER', 'Photos', '24 items'], ['FILM', 'Big Buck Bunny (trailer).mkv', '0:33 · 7.6 MB']],
  Music: [['FOLDER', 'Dust Road', '3 songs'], ['FOLDER', 'Green Hours', '4 songs'], ['FOLDER', 'Low Tide', '3 songs'],
    ['FOLDER', 'Night Drive', '4 songs'], ['FOLDER', 'Paper Boats', '5 songs'], ['FOLDER', 'Soft Signals', '3 songs']],
};

function drawPlaces(ctx, focus) {
  ctx.fillStyle = C.BG;
  ctx.fillRect(0, 0, W, H);
  shellHead(ctx, { title: 'Files', sub: 'Your Folders' });
  // the tabs: L, Files (chosen), Network, R
  let x = 16;
  x += cap(ctx, 'L', x, 82) + 6;
  const fw = Math.ceil(textW(ctx, 'Files', 16)) + 24;
  fillRound(ctx, x, 60, fw, 44, 12, C.BUTTON);
  text(ctx, 'Files', 16, C.TEXT, x + fw / 2, 82, 2);
  x += fw + 6;
  const nw = Math.ceil(textW(ctx, 'Network', 16)) + 24;
  fillRound(ctx, x, 60, nw, 44, 12, C.SURFACE);
  text(ctx, 'Network', 16, C.DIM, x + nw / 2, 82, 2);
  x += nw + 6;
  cap(ctx, 'R', x, 82);
  PLACES.forEach((p, i) => {
    const y = 116 + i * 84, w = 608, cx = 16;
    fillRound(ctx, cx, y, w, 76, 12, C.BUTTON);
    if (i === focus) ring(ctx, cx, y, w, 76, 12, C.ACCENT);
    glyph(ctx, 'CARD', cx + 14, y + 11, 2, C.TEXT);
    text(ctx, p.name, 16, C.TEXT, cx + 46, y + 21);
    text(ctx, p.free, 12.5, C.TEXT, cx + w - 16, y + 21, 1);
    fillRound(ctx, cx + 46, y + 38, w - 62, 6, 3, C.TRACK);
    fillRound(ctx, cx + 46, y + 38, Math.round((w - 62) * p.frac), 6, 3, C.ACCENT);
    text(ctx, p.used, 12.5, C.DIM, cx + 46, y + 58);
  });
  hints(ctx, [[['A'], 'Open'], [['B'], 'Main menu'], [['X'], 'More'], [['Y'], 'Select'], [['L', 'R'], 'Tab'],
    [['L2', 'R2'], 'Sections']]);
}

function drawFolder(ctx, path, focus) {
  const name = path[path.length - 1];
  const rows = FOLDERS[name];
  ctx.fillStyle = C.BG;
  ctx.fillRect(0, 0, W, H);
  glyph(ctx, 'BACK', 28, 14, 3, C.TEXT);
  text(ctx, name, 24, C.TEXT, 76, 20);
  text(ctx, ['Files', ...path].join(' › '), 12.5, C.DIM, 76, 39);
  text(ctx, CLOCK, 16, C.TEXT, 575, 27, 1);
  glyph(ctx, 'MORE', 591, 24, 2, C.TEXT);
  rows.forEach(([g, n, meta], i) => {
    const y = 60 + i * 52;
    if (i === focus) {
      fillRound(ctx, 16, y, 608, 48, 12, C.BUTTON);
      ring(ctx, 16, y, 608, 48, 12, C.ACCENT);
    }
    glyphMid(ctx, g, 40, y + 24, 2, C.TEXT);
    text(ctx, n, 16, C.TEXT, 64, y + 24, 0, 380);
    text(ctx, meta, 12.5, C.DIM, 608, y + 24, 1);
  });
  text(ctx, `${rows.length} items · 182 GB free`, 12.5, C.DIM, 16, 437);
  hints(ctx, [[['A'], 'Play / open'], [['B'], 'Up'], [['X'], 'More'], [['Y'], 'Select'], [['SELECT'], 'Now playing'],
    [['L2', 'R2'], 'Sections']]);
}

// the top panel: the storage pane for a card, a folder's or a file's preview inside one
function drawPlaceTop(ctx, i) {
  const p = PLACES[i];
  ctx.fillStyle = C.BG;
  ctx.fillRect(0, 0, W, H);
  paneBrand(ctx);
  caps(ctx, 'Storage', C.DIM, 44, 80);
  text(ctx, p.name, 28, C.TEXT, 44, 110);
  text(ctx, i === 0 ? '/mnt/sdcard' : '/mnt/sdcard2', 12.5, C.DIM, 44, 142);
  text(ctx, p.free, 32, C.TEXT, 44, 187);
  text(ctx, p.used, 12.5, C.DIM, 596, 196, 1);
  // the bar: what fills the card, by kind
  const bx = 44, bw = 552;
  fillRound(ctx, bx, 218, bw, 22, 6, C.TRACK);
  const kinds = i === 0 ? [[0.07, C.ACCENT], [0.03, C.TEXT], [0.02, C.DIM], [0.14, '#55565c']] : [[0.01, C.ACCENT], [0.24, C.TEXT], [0.06, '#55565c']];
  let x = bx;
  ctx.save();
  rr(ctx, bx, 218, bw, 22, 6);
  ctx.clip();
  kinds.forEach(([f, col]) => {
    const w = Math.max(4, Math.round(bw * f));
    ctx.fillStyle = col;
    ctx.fillRect(x, 218, w - 2, 22);
    x += w;
  });
  ctx.restore();
  caps(ctx, 'What fills it', C.DIM, 44, 264);
  const rows = i === 0
    ? [['Videos', '3 videos', '17 GB', C.ACCENT], ['Music', '19 songs', '7 GB', C.TEXT], ['Books', '2 books', '4 GB', C.DIM], ['Other', '', '36 GB', '#55565c']]
    : [['Videos', '', '0.4 GB', C.ACCENT], ['Music', '214 songs', '14 GB', C.TEXT], ['Other', '', '3.6 GB', '#55565c']];
  rows.forEach(([n, c, s, col], k) => {
    const cx = 44 + (k % 2) * 286, cy = 291 + ((k / 2) | 0) * 28;
    fillRound(ctx, cx, cy - 5, 10, 10, 2, col);
    const nw = text(ctx, n, 14, C.TEXT, cx + 20, cy);
    if (c) text(ctx, c, 12.5, C.DIM, cx + 28 + nw, cy);
    text(ctx, s, 12.5, C.TEXT, cx + 266, cy, 1);
  });
  text(ctx, 'Videos, Music and Books as your library lists them. Photos and the rest are in Other.', 12.5, C.DIM, 44, 360, 0, 552);
  let kx = 44;
  [['A', 'Open'], ['X', 'More']].forEach(([k, l]) => {
    kx += outlineCap(ctx, k, kx, 401, C.TEXT, 19) + 6;
    kx += text(ctx, l, 12.5, C.DIM, kx, 401) + 16;
  });
}
function drawRowTop(ctx, path, focus) {
  const name = path[path.length - 1];
  const [g, n, meta] = FOLDERS[name][focus];
  const isFile = g !== 'FOLDER';
  pane(ctx, {
    label: isFile ? 'Video' : 'Folder', title: n,
    rows: isFile ? [['Length', '0:33'], ['Size', '7.6 MB'], ['In', name]] : [['Holds', meta], ['In', ['Files', ...path].join(' › ')]],
    keys: isFile ? [['A', 'Play'], ['X', 'More'], ['Y', 'Select']] : [['A', 'Open'], ['X', 'More'], ['Y', 'Select']],
  });
}

function filesScene() {
  const loop = 18;
  // where the cursor is, step by step: [path (empty: the cards), focus]
  const S = (at, path, focus) => ({ at, path, focus });
  const steps = [
    S(0, [], 0), S(1.6, [], 1), S(3.0, [], 0), S(4.4, ['Media'], 0), S(5.6, ['Media'], 1), S(6.6, ['Media'], 2),
    S(7.6, ['Media'], 3), S(9.0, ['Media', 'Music'], 0), S(10.2, ['Media', 'Music'], 1), S(11.2, ['Media', 'Music'], 2),
    S(12.2, ['Media', 'Music'], 3), S(14.0, ['Media'], 3), S(15.6, [], 0),
  ];
  const bottom = layerCache((ctx, s) => (s.path.length ? drawFolder(ctx, s.path, s.focus) : drawPlaces(ctx, s.focus)));
  const top = layerCache((ctx, s) => (s.path.length ? drawRowTop(ctx, s.path, s.focus) : drawPlaceTop(ctx, s.focus)));
  const keyOf = (s) => s.path.join('/') + '#' + s.focus;
  return {
    loop,
    drawBottom(ctx, t) {
      const s = steps[stepAt(steps, t % loop)];
      ctx.drawImage(bottom(keyOf(s), s), 0, 0);
    },
    drawTop(ctx, t) {
      const s = steps[stepAt(steps, t % loop)];
      ctx.drawImage(top(keyOf(s), s), 0, 0);
    },
  };
}

// ---------------------------------------------------------------------------
// Web (Library): Music's Albums grid, the focus moving and the list gliding a row down and back
// ---------------------------------------------------------------------------
const ART = 110, PITCH_X = 124, CELL_H = ART + 6 + 16 + 2 + 14, PITCH_Y = CELL_H + 12, GRID_Y = 116;

function drawAlbumsChrome(ctx) {
  shellHead(ctx, { title: 'Music', sub: `From Music on this card · ${ALBUMS.length} albums · 13 artists · 62 songs` });
  // the view tabs and the shuffle key
  let x = 16;
  [['Albums', String(ALBUMS.length)], ['Artists', '13'], ['Playlists', '1'], ['Folders', '']].forEach(([n, c], i) => {
    const w = Math.ceil(textW(ctx, n, 16) + (c ? textW(ctx, c, 14) + 8 : 0)) + 24;
    if (i === 0) fillRound(ctx, x, 60, w, 44, 12, C.BUTTON);
    const nw = text(ctx, n, 16, i === 0 ? C.TEXT : C.DIM, x + 12, 82);
    if (c) text(ctx, c, 14, C.DIM, x + 12 + nw + 8, 82);
    x += w + 6;
  });
  key(ctx, 560, 60, 64, 46);
  glyph(ctx, 'SHUFFLE', 569, 74, 2, C.TEXT);
  outlineCap(ctx, 'Y', 596, 81, C.TEXT);
  hints(ctx, [[['A'], 'Open'], [['Y'], 'Random'], [['X'], 'More'], [['L', 'R'], 'View'], [['B'], 'Main menu']]);
}
function drawAlbumSheet(ctx) {
  // every album's cell, top down, in one tall layer (the list scrolls over it)
  ALBUMS.forEach(([n, a], i) => {
    const x = 16 + (i % 5) * PITCH_X, y = ((i / 5) | 0) * PITCH_Y + 4;
    ctx.save();
    rr(ctx, x, y, ART, ART, 12);
    ctx.clip();
    ctx.drawImage(cover(i, ART), x, y);
    ctx.restore();
    text(ctx, n, 13, C.TEXT, x, y + ART + 6 + 8, 0, ART);
    text(ctx, a, 12, C.DIM, x, y + ART + 6 + 16 + 2 + 7, 0, ART);
  });
}

function albumsScene() {
  const loop = 18;
  // the focus: [index]; the list's top row follows it (the smooth list's glide)
  const walk = [[0, 0], [1.4, 1], [2.6, 2], [3.8, 7], [5.2, 12], [6.6, 13], [7.8, 14], [9.2, 9], [10.6, 4], [12.0, 3],
    [13.4, 8], [14.8, 6], [16.2, 0]];
  const steps = walk.map(([at, f]) => ({ at, focus: f }));
  const rowOf = (f) => (f / 5) | 0;
  // the top row shown: the list keeps the focused row inside the two rows that fit
  const topRows = [];
  {
    let top = 0;
    steps.forEach((s) => {
      const r = rowOf(s.focus);
      if (r > top + 1) top = r - 1;
      if (r < top) top = r;
      topRows.push(top);
    });
  }
  let chrome = null, sheet = null;
  const topLayer = layerCache((ctx, i) => {
    const [n, a, k] = ALBUMS[i];
    pane(ctx, { label: 'Album', title: n, sub: a, cover: cover(i), rows: [['Songs', String(k)]], keys: [['A', 'Open'], ['X', 'More']] });
  });
  const GLIDE = 0.32;
  const scrollAt = (t) => {
    const i = stepAt(steps, t);
    const prev = topRows[(i + steps.length - 1) % steps.length];
    const k = ease((t - steps[i].at) / GLIDE);
    return (prev + (topRows[i] - prev) * k) * PITCH_Y;
  };
  return {
    loop,
    drawBottom(ctx, t) {
      t %= loop;
      if (!chrome) {
        chrome = canvas();
        drawAlbumsChrome(chrome.getContext('2d'));
        sheet = canvas(W, Math.ceil(ALBUMS.length / 5) * PITCH_Y + 8);
        drawAlbumSheet(sheet.getContext('2d'));
      }
      ctx.fillStyle = C.BG;
      ctx.fillRect(0, 0, W, H);
      const sc = Math.round(scrollAt(t));
      const viewY = GRID_Y - 4, viewH = 450 - viewY;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, viewY, W, viewH);
      ctx.clip();
      ctx.drawImage(sheet, 0, sc, W, viewH, 0, viewY, W, viewH);
      const f = steps[stepAt(steps, t)].focus;
      const fx = 16 + (f % 5) * PITCH_X, fy = viewY + 4 + rowOf(f) * PITCH_Y - sc;
      ring(ctx, fx - 4, fy - 4, ART + 8, ART + 8, 15, C.ACCENT);
      ctx.restore();
      ctx.drawImage(chrome, 0, 0);
    },
    drawTop(ctx, t) {
      const f = steps[stepAt(steps, t % loop)].focus;
      ctx.drawImage(topLayer(f, f), 0, 0);
    },
  };
}

// ---------------------------------------------------------------------------
// The API
// ---------------------------------------------------------------------------
export const SCREEN_CHAPTERS = ['hero', 'movies', 'music', 'manga', 'files', 'web', 'controls', 'install'];

export function createScreens() {
  const fonts = [
    new FontFace(PIX, `url(${BASE}PixelifySans-Regular.ttf)`),
    new FontFace(INTER, `url(${BASE}Inter-Regular.ttf)`),
    new FontFace(INTER_B, `url(${BASE}Inter-Bold.ttf)`),
  ];
  const ready = Promise.all([
    ...fonts.map((f) => f.load().then((ff) => document.fonts.add(ff)).catch(() => null)),
    loadImage('bbb-frame.jpg').then((i) => { IMG.bbb = i; }),
    loadImage('manga-page.png').then((i) => { IMG.manga = i; }),
    loadImage('logo-small.png').then((i) => { IMG.logo = i; }),
  ]).then(() => { metricCache.clear(); });

  const home = homeScene();
  const chapters = {
    hero: home,
    movies: filmScene(0),
    music: musicScene(),
    manga: mangaScene(),
    files: filesScene(),
    web: albumsScene(),
    controls: home,
    install: filmScene(6),
  };
  return { ready, chapters, chapter: (id) => chapters[id] || chapters.hero };
}

// the glyphs the scenes use, copied from src/ui_glyphs.h (its GLYPH rows, unchanged)
const GLYPHS = {
  CLOCK: ["###########", "#.........#", "#....#....#", "#....#....#", "#....#....#", "#....####.#", "#.........#", "#.........#", "#.........#", "#.........#", "###########"],
  FOLDER: ["#####......", "###########", "###########", "###########", "###########", "###########", "###########", "###########", "###########"],
  FILM: ["###########", "#.#.#.#.#.#", "###########", "###########", "###########", "###########", "###########", "#.#.#.#.#.#", "###########"],
  NOTE: ["......####", "......####", "......#..#", "......#...", "......#...", "......#...", "...####...", "..#####...", "..#####...", "...###...."],
  BOOK: ["###.....###", "#####.#####", "#####.#####", "#####.#####", "#####.#####", "#####.#####", "#####.#####", "#####.#####", "..###.###.."],
  BLOCKS: ["#####.#####", "#####.#####", "#####.#####", "#####.#####", "#####.#####", "...........", "#####...#..", "#####...#..", "#####.#####", "#####...#..", "#####...#.."],
  GEAR: ["...###...", ".#.###.#.", "#########", ".###.###.", "###...###", ".###.###.", "#########", ".#.###.#.", "...###..."],
  INFO: ["#########", "#.......#", "#...#...#", "#.......#", "#...#...#", "#...#...#", "#...#...#", "#.......#", "#########"],
  GRID: ["####.####", "####.####", "####.####", "####.####", ".........", "####.####", "####.####", "####.####", "####.####"],
  MORE: ["###.###.###", "###.###.###", "###.###.###"],
  BACK: ["....##", "...##.", "..##..", ".##...", "##....", ".##...", "..##..", "...##.", "....##"],
  CARD: ["...#######", "..##.#.#.#", ".###.#.#.#", ".#########", ".#########", ".#########", ".#########", ".#########", ".#########", ".#########"],
  PLAY: ["##......", "####....", "######..", "########", "########", "######..", "####....", "##......"],
  PAUSE: ["###..###", "###..###", "###..###", "###..###", "###..###", "###..###", "###..###", "###..###"],
  PAUSE_BIG: ["####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####", "####..####"],
  PREV: ["##.....##", "##....###", "##..#####", "#########", "#########", "##..#####", "##....###", "##.....##"],
  NEXT: ["##.....##", "###....##", "#####..##", "#########", "#########", "#####..##", "###....##", "##.....##"],
  REW: ["....##....##", "..####..####", "############", "############", "..####..####", "....##....##"],
  FF: ["##....##....", "####..####..", "############", "############", "####..####..", "##....##...."],
  HEART_O: [".###...###.", "#...#.#...#", "#....#....#", "#.........#", "#.........#", ".#.......#.", "..#.....#..", "...#...#...", "....#.#....", ".....#....."],
  PLUS: ["...###...", "...###...", "...###...", "#########", "#########", "#########", "...###...", "...###...", "...###..."],
  STOP: ["########", "########", "########", "########", "########", "########", "########", "########"],
  CC: ["###########", "###########", "#.......###", "###########", "###########", "##.....##.#", "###########", "###########"],
  SPEAKER: ["....#....", "...##..#.", "####.#..#", "####..#.#", "####..#.#", "####.#..#", "...##..#.", "....#...."],
  PICTURE: ["###########", "#.........#", "#......##.#", "#......##.#", "#....#....#", "#...###...#", "#..#####..#", "#.#######.#", "#.........#", "###########"],
  SPEED: ["...#####...", "..#.....#..", ".#......##.", "#......##.#", "#.....##..#", "#....##...#", "#.........#"],
  LOOP: [".......#...", ".########..", "#......#...", "#.........#", "#.........#", "...#......#", "..########.", "...#......."],
  SHUFFLE: [".........#.", "##.....####", "..#...#..#.", "...#.#.....", "....#......", "...#.#.....", "..#...#..#.", "##.....####", ".........#."],
  EQ: [".#...#...#.", ".#..###..#.", ".#..###..#.", "###..#...#.", "###..#...#.", ".#...#..###", ".#...#..###", ".#...#...#.", ".#...#...#."],
  ARTVIZ: ["###########", "#.........#", "#......##.#", "#......##.#", "#.........#", "#.....#...#", "#.#...#.#.#", "#.#.#.#.#.#", "#.#.#.#.#.#", "###########"],
  CHAPTERS: ["###.#######", "###.#######", "...........", "###.#####..", "###.#####..", "...........", "###.######.", "###.######."],
  RIGHT: ["##...", ".##..", "..##.", "...##", "..##.", ".##..", "##..."],
  LEFT: ["...##", "..##.", ".##..", "##...", ".##..", "..##.", "...##"],
  UP: ["....#....", "...###...", "..##.##..", ".##...##.", "##.....##"],
  DOWN: ["##.....##", ".##...##.", "..##.##..", "...###...", "....#...."],
  CAP_LEFT: ["....#", "...##", "..###", ".####", "#####", ".####", "..###", "...##", "....#"],
  CAP_RIGHT: ["#....", "##...", "###..", "####.", "#####", "####.", "###..", "##...", "#...."],
  CAP_UP: ["....#....", "...###...", "..#####..", ".#######.", "#########"],
  CAP_DOWN: ["#########", ".#######.", "..#####..", "...###...", "....#...."],
  FILE: ["#######...", "#.....##..", "#.....#.#.", "#.....####", "#........#", "#........#", "#........#", "#........#", "#........#", "##########"],
  PAGE: ["#######...", "#.....##..", "#.....#.#.", "#.....####", "#.######.#", "#........#", "#.######.#", "#........#", "#.####...#", "##########"],
  COMIC: ["##########", "#....#...#", "#....#...#", "#....#...#", "##########", "#..#.....#", "#..#.....#", "#..#.....#", "#..#.....#", "##########"],
};
