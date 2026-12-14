// Temas do Morph: modo (escuro/claro) + cor de destaque.
// Script clássico carregado no <head> para aplicar o tema antes da página aparecer (sem "piscar").
// Os módulos usam window.Morph.
(function () {
  const KEY = 'fitness-ai:v1';

  // [nome, cor no escuro, variação clara no escuro, cor no modo claro]
  const ACCENTS = {
    verde: ['Verde', '#8ae21e', '#b0f05a', '#4c8c06'],
    amarelo: ['Amarelo', '#facc15', '#fde047', '#a16207'],
    laranja: ['Laranja', '#ff8a1f', '#ffb366', '#c2410c'],
    vermelho: ['Vermelho', '#ff4d4d', '#ff8a8a', '#c81e1e'],
    rosa: ['Rosa', '#f472b6', '#f9a8d4', '#be185d'],
    roxo: ['Roxo', '#a78bfa', '#c4b5fd', '#6d28d9'],
    azul: ['Azul', '#3b9eff', '#7cc0ff', '#1d64d8'],
    ciano: ['Ciano', '#22d3ee', '#67e8f9', '#0e7490'],
    branco: ['Monocromático', '#e5e5e5', '#ffffff', '#171717'],
  };

  const MODES = {
    escuro: {
      '--bg': '#0a0a0a', '--bg-2': '#101010', '--card': '#151515', '--card-2': '#1c1c1c', '--line': '#272727',
      '--line-2': '#3a3a3a', '--hover': '#232323', '--text': '#f5f5f5', '--muted': '#a0a0a0', '--dim': '#6e6e6e',
      '--red': '#f87171', '--amber': '#fbbf24', '--blue': '#60a5fa', '--on-accent': '#0b0b0b',
      '--tint-rgb': '255,255,255', '--overlay-rgb': '10,10,10', '--shadow': '0 10px 30px rgba(0,0,0,.35)',
    },
    claro: {
      '--bg': '#f3f3f1', '--bg-2': '#ffffff', '--card': '#ffffff', '--card-2': '#f1f1ee', '--line': '#e2e2de',
      '--line-2': '#cfcfca', '--hover': '#ececea', '--text': '#141414', '--muted': '#575757', '--dim': '#8a8a8a',
      '--red': '#dc2626', '--amber': '#b45309', '--blue': '#2563eb', '--on-accent': '#ffffff',
      '--tint-rgb': '0,0,0', '--overlay-rgb': '255,255,255', '--shadow': '0 10px 30px rgba(0,0,0,.08)',
    },
  };

  const hexToRgb = (h) => { const n = parseInt(h.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

  function normalize(t) {
    return { mode: MODES[t?.mode] ? t.mode : 'escuro', accent: ACCENTS[t?.accent] ? t.accent : 'verde' };
  }

  function apply(theme) {
    const t = normalize(theme);
    const root = document.documentElement;
    const a = ACCENTS[t.accent];
    const main = t.mode === 'claro' ? a[3] : a[1];
    const vars = {
      ...MODES[t.mode],
      '--green': main,
      '--green-2': t.mode === 'claro' ? a[3] : a[2],
      '--accent-rgb': hexToRgb(main),
      '--green-soft': `rgba(${hexToRgb(main)}, ${t.mode === 'claro' ? '.10' : '.12'})`,
    };
    // Monocromático no escuro: texto sobre o destaque precisa ser escuro; no claro, branco.
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    root.dataset.mode = t.mode;
    root.dataset.accent = t.accent;
    root.style.colorScheme = t.mode === 'claro' ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t.mode === 'claro' ? '#ffffff' : '#000000';
    if (window.Chart) {
      Chart.defaults.color = vars['--muted'];
      Chart.defaults.borderColor = vars['--line'];
    }
    return t;
  }

  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  // Cores para gráficos (lidas na hora, sempre do tema atual)
  const c = {
    get accent() { return css('--green'); },
    get text() { return css('--text'); },
    get tick() { return css('--muted'); },
    get dim() { return css('--dim'); },
    get grid() { return css('--line'); },
    get line() { return css('--line-2'); },
    get tip() { return css('--card-2'); },
    get bg() { return css('--card'); },
    get blue() { return css('--blue'); },
    accentA: (alpha) => `rgba(${css('--accent-rgb')},${alpha})`,
  };

  // Aplica o tema salvo antes do primeiro desenho da página.
  try {
    const raw = localStorage.getItem(KEY);
    apply(raw ? JSON.parse(raw).settings?.theme : null);
  } catch (e) {
    apply(null);
  }

  window.Morph = { ACCENTS, MODES, apply, normalize, c };
})();
