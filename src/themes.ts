export interface ThemePreset {
  key: string;
  label: string;
  dark: boolean;
  canvas: string;
  sidebar: string;
  composer: string;
  field: string;
  bubble: string;
  menu: string;
  line: string;
  lineStrong: string;
  hover: string;
  selected: string;
  text: string;
  soft: string;
  muted: string;
  faint: string;
  accent: string;
  onAccent: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    key: 'graphite', label: 'Graphite', dark: true,
    canvas: '#0a0a0a', sidebar: '#101010', composer: '#141414', field: '#1b1b1b', bubble: '#1a1a1a', menu: '#181818',
    line: 'rgba(255,255,255,0.08)', lineStrong: 'rgba(255,255,255,0.16)', hover: 'rgba(255,255,255,0.05)', selected: 'rgba(255,255,255,0.10)',
    text: '#f2f2f2', soft: '#d4d4d4', muted: '#8c8c8c', faint: '#5c5c5c', accent: '#f2f2f2', onAccent: '#0a0a0a',
  },
  {
    key: 'pitch', label: 'Pitch', dark: true,
    canvas: '#000000', sidebar: '#080808', composer: '#0f0f0f', field: '#171717', bubble: '#151515', menu: '#141414',
    line: 'rgba(255,255,255,0.09)', lineStrong: 'rgba(255,255,255,0.18)', hover: 'rgba(255,255,255,0.06)', selected: 'rgba(255,255,255,0.11)',
    text: '#f5f5f5', soft: '#d6d6d6', muted: '#8a8a8a', faint: '#5a5a5a', accent: '#f5f5f5', onAccent: '#000000',
  },
  {
    key: 'midnight', label: 'Midnight', dark: true,
    canvas: '#0a0e17', sidebar: '#0e1420', composer: '#121927', field: '#182235', bubble: '#162032', menu: '#141d2e',
    line: 'rgba(148,163,184,0.12)', lineStrong: 'rgba(148,163,184,0.22)', hover: 'rgba(148,163,184,0.07)', selected: 'rgba(88,166,255,0.14)',
    text: '#f0f4fa', soft: '#c7d2e4', muted: '#8294b0', faint: '#4e607c', accent: '#58a6ff', onAccent: '#07101d',
  },
  {
    key: 'moss', label: 'Moss', dark: true,
    canvas: '#0b120e', sidebar: '#0f1813', composer: '#131f18', field: '#1a2920', bubble: '#17251d', menu: '#15221a',
    line: 'rgba(167,243,208,0.10)', lineStrong: 'rgba(167,243,208,0.20)', hover: 'rgba(167,243,208,0.06)', selected: 'rgba(52,211,153,0.14)',
    text: '#edf5f0', soft: '#c4d9cc', muted: '#7fa18d', faint: '#4d6b59', accent: '#34d399', onAccent: '#052014',
  },
  {
    key: 'ember', label: 'Ember', dark: true,
    canvas: '#140e0b', sidebar: '#1a120e', composer: '#211712', field: '#2b1f18', bubble: '#261b15', menu: '#231813',
    line: 'rgba(251,146,60,0.12)', lineStrong: 'rgba(251,146,60,0.22)', hover: 'rgba(255,237,213,0.06)', selected: 'rgba(251,146,60,0.16)',
    text: '#f7efe9', soft: '#dbc9bc', muted: '#a38977', faint: '#6d5748', accent: '#fb923c', onAccent: '#1c0f06',
  },
  {
    key: 'plum', label: 'Plum', dark: true,
    canvas: '#110c16', sidebar: '#16101d', composer: '#1c1525', field: '#241b30', bubble: '#21182c', menu: '#1e1628',
    line: 'rgba(196,181,253,0.11)', lineStrong: 'rgba(196,181,253,0.22)', hover: 'rgba(196,181,253,0.06)', selected: 'rgba(167,139,250,0.16)',
    text: '#f3edfa', soft: '#d3c5e3', muted: '#9782ad', faint: '#65527a', accent: '#a78bfa', onAccent: '#140924',
  },
  {
    key: 'paper', label: 'Paper', dark: false,
    canvas: '#ffffff', sidebar: '#f5f5f5', composer: '#f5f5f5', field: '#efefef', bubble: '#f2f2f2', menu: '#eeeeee',
    line: '#e4e4e4', lineStrong: '#cccccc', hover: 'rgba(0,0,0,0.05)', selected: 'rgba(0,0,0,0.09)',
    text: '#0a0a0a', soft: '#2b2b2b', muted: '#5c5c5c', faint: '#969696', accent: '#0a0a0a', onAccent: '#ffffff',
  },
  {
    key: 'linen', label: 'Linen', dark: false,
    canvas: '#f8f5ef', sidebar: '#f0ebe2', composer: '#f0ebe2', field: '#e8e2d7', bubble: '#ece6db', menu: '#eae3d8',
    line: '#dfd6c7', lineStrong: '#c9bdab', hover: 'rgba(31,25,20,0.05)', selected: 'rgba(194,89,26,0.12)',
    text: '#1f1914', soft: '#3d332a', muted: '#706357', faint: '#a69788', accent: '#c2591a', onAccent: '#fffaf5',
  },
  {
    key: 'sky', label: 'Sky', dark: false,
    canvas: '#f4f8fd', sidebar: '#e9f1fa', composer: '#eaf2fb', field: '#e0eaf7', bubble: '#e6eff9', menu: '#e4eef9',
    line: '#d4e1f0', lineStrong: '#b8cde6', hover: 'rgba(15,27,45,0.05)', selected: 'rgba(37,99,235,0.12)',
    text: '#0f1b2d', soft: '#283952', muted: '#586d8a', faint: '#8fa4bf', accent: '#2563eb', onAccent: '#ffffff',
  },
  {
    key: 'sage', label: 'Sage', dark: false,
    canvas: '#f3f8f4', sidebar: '#e7f1ea', composer: '#e9f2ec', field: '#dfece3', bubble: '#e4efe7', menu: '#e2eee6',
    line: '#d0e2d5', lineStrong: '#b2ceb9', hover: 'rgba(18,34,24,0.05)', selected: 'rgba(22,128,74,0.12)',
    text: '#122218', soft: '#294031', muted: '#54705d', faint: '#8aa392', accent: '#16804a', onAccent: '#ffffff',
  },
  {
    key: 'rose', label: 'Rose', dark: false,
    canvas: '#fdf6f8', sidebar: '#f7eaef', composer: '#f8ecef', field: '#f2e1e7', bubble: '#f5e6eb', menu: '#f4e4e9',
    line: '#ead3dc', lineStrong: '#d9b5c3', hover: 'rgba(36,20,25,0.05)', selected: 'rgba(214,51,108,0.12)',
    text: '#241419', soft: '#472a33', muted: '#7d5663', faint: '#b08b97', accent: '#d6336c', onAccent: '#ffffff',
  },
];

export function applyThemePreset(key: string): ThemePreset {
  const preset = THEME_PRESETS.find((p) => p.key === key) || THEME_PRESETS[0];
  const root = document.documentElement;
  root.style.setProperty('--v-canvas', preset.canvas);
  root.style.setProperty('--v-sidebar', preset.sidebar);
  root.style.setProperty('--v-composer', preset.composer);
  root.style.setProperty('--v-field', preset.field);
  root.style.setProperty('--v-bubble', preset.bubble);
  root.style.setProperty('--v-menu', preset.menu);
  root.style.setProperty('--v-line', preset.line);
  root.style.setProperty('--v-line-strong', preset.lineStrong);
  root.style.setProperty('--v-hover', preset.hover);
  root.style.setProperty('--v-selected', preset.selected);
  root.style.setProperty('--v-text', preset.text);
  root.style.setProperty('--v-soft', preset.soft);
  root.style.setProperty('--v-muted', preset.muted);
  root.style.setProperty('--v-faint', preset.faint);
  root.style.setProperty('--v-accent', preset.accent);
  root.style.setProperty('--v-on-accent', preset.onAccent);
  root.classList.toggle('dark', preset.dark);
  root.classList.toggle('light', !preset.dark);
  return preset;
}
