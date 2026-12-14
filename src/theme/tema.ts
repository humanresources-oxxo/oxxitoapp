// src/theme/tema.ts
// Dark mode. Decided once when the app opens:
// - The choice in Perfil → Apariencia ('oxxito:tema': automatico | claro |
//   oscuro; read straight from localStorage on the web, so it is known before
//   any style exists). Automático follows the phone; a change of the phone's
//   setting applies the next time the app opens (never reloads mid-task).
// - tokens.ts swaps its palette (colors, gradients, glass) with `oscuro`.
// - Most screens write some colors by hand in their StyleSheet.create, so
//   every StyleSheet.create of the app goes through `aOscuro`, which turns
//   each color by what it paints: light backgrounds and borders become dark
//   surfaces (keeping their tint), dark text becomes light, and colored text
//   that would be under 4.5:1 on the dark card is lightened. Red buttons,
//   white text on red and colored icons stay as they are.
// - A style wrapped in `fijo()` keeps its light colors (the signature pad:
//   the signature goes on a white document).
// It must be imported before any screen (index.ts).
import { Appearance, Platform, StyleSheet } from 'react-native';

export type PreferenciaTema = 'automatico' | 'claro' | 'oscuro';
export const CLAVE_TEMA = 'oxxito:tema';

function leerPreferencia(): PreferenciaTema {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return 'automatico';
  try {
    const v = localStorage.getItem(CLAVE_TEMA);
    return v === 'claro' || v === 'oscuro' ? v : 'automatico';
  } catch {
    return 'automatico';
  }
}

function sistemaOscuro() {
  if (Platform.OS === 'web') {
    try {
      return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  }
  return Appearance.getColorScheme() === 'dark';
}

export const preferenciaTema = leerPreferencia();
export const oscuro = preferenciaTema === 'oscuro' || (preferenciaTema === 'automatico' && sistemaOscuro());

// Saves the choice; on the web the app reopens with it.
export function elegirTema(p: PreferenciaTema) {
  if (Platform.OS !== 'web') return;
  try {
    if (p === 'automatico') localStorage.removeItem(CLAVE_TEMA);
    else localStorage.setItem(CLAVE_TEMA, p);
  } catch {
    return;
  }
  window.location.reload();
}

// Dark palette (warm, so the OXXO red still sits well on it).
export const paletaOscura = {
  bg: '#15110F',
  card: '#221C1A',
  ink: '#F5EEEA',
  ink2: '#C9BCB6',
  ink3: '#B3A59F',
  placeholder: '#8C7F79',
  line: '#3A302C',
  line2: '#4A3E39',
  cream: '#3A2A1F',
  field: '#1A1513',
  oxRedDark: '#FF8086',
  rojoTexto: '#FA505A',
  velo: 'rgba(0,0,0,.62)',
};

// ---------- color math ----------
type Rgba = { r: number; g: number; b: number; a: number };

function leer(c: string): Rgba | null {
  const s = c.trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return { r: parseInt(m[1][0] + m[1][0], 16), g: parseInt(m[1][1] + m[1][1], 16), b: parseInt(m[1][2] + m[1][2], 16), a: 1 };
  m = s.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16), a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  return null;
}

const escribir = ({ r, g, b, a }: Rgba) => {
  const R = Math.round(r), G = Math.round(g), B = Math.round(b);
  if (a >= 1) return '#' + [R, G, B].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `rgba(${R},${G},${B},${Math.round(a * 100) / 100})`;
};

const canal = (v: number) => {
  v /= 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminancia = ({ r, g, b }: Rgba) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
const contraste = (x: Rgba, y: Rgba) => {
  const a = luminancia(x), b = luminancia(y);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

function aHsl({ r, g, b }: Rgba) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

function deHsl(h: number, s: number, l: number, a: number): Rgba {
  const k = (n: number) => (n + h / 30) % 12;
  const f = (n: number) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a };
}

const CARD = leer(paletaOscura.card)!;

// Light background or border → dark, keeping a bit of its tint.
function superficie(c: Rgba, base: number): Rgba | null {
  if (c.a < 1) {
    if (luminancia(c) > 0.5) return { ...CARD, a: c.a };
    if (c.a < 0.3) return { r: 255, g: 240, b: 232, a: Math.min(1, c.a * 1.4) };
    return null;
  }
  const { h, s, l } = aHsl(c);
  if (l <= 0.6) return null;
  if (s < 0.06) return l > 0.985 && base === 0.1 ? CARD : deHsl(15, 0.12, base + (1 - l) * 0.55, 1);
  return deHsl(h, Math.min(s, 0.42), base + (1 - l) * 0.55, 1);
}

// Text: readable on the dark card (4.5:1).
function texto(c: Rgba): Rgba | null {
  if (contraste({ ...c, a: 1 }, CARD) >= 4.5) return null;
  const { h, s, l } = aHsl(c);
  let nueva = s < 0.3 ? 0.96 - l * 0.85 : l;
  const sat = s < 0.3 ? Math.min(s, 0.15) : s;
  let x = deHsl(h, sat, nueva, c.a);
  while (contraste({ ...x, a: 1 }, CARD) < 4.5 && nueva < 0.95) {
    nueva += 0.02;
    x = deHsl(h, sat, nueva, c.a);
  }
  return x;
}

const FONDOS = ['backgroundColor'];
const BORDES = ['borderColor', 'borderTopColor', 'borderBottomColor', 'borderLeftColor', 'borderRightColor'];
const TEXTOS = ['color', 'textDecorationColor'];

function cambiar(valor: unknown, como: (c: Rgba) => Rgba | null) {
  if (typeof valor !== 'string') return valor;
  const c = leer(valor);
  if (!c) return valor;
  const n = como(c);
  return n ? escribir(n) : valor;
}

const FIJO = Symbol('fijo');
// Keeps the light colors of this style in dark mode.
export function fijo<T extends object>(estilo: T): T {
  // Enumerable: a spread (escalaTexto) copies symbol keys too; React Native
  // ignores them.
  Object.defineProperty(estilo, FIJO, { value: true, enumerable: true });
  return estilo;
}

export function aOscuro<T extends Record<string, any>>(estilo: T): T {
  if (!estilo || typeof estilo !== 'object' || (estilo as any)[FIJO]) return estilo;
  const salida: Record<string, any> = { ...estilo };
  for (const k of FONDOS) if (k in salida) salida[k] = cambiar(salida[k], (c) => superficie(c, 0.1));
  for (const k of BORDES) if (k in salida) salida[k] = cambiar(salida[k], (c) => superficie(c, 0.2));
  for (const k of TEXTOS) if (k in salida) salida[k] = cambiar(salida[k], texto);
  return salida as T;
}

// Colors written by hand outside StyleSheet.create (one per level, per
// state...) don't go through aOscuro on their own: these give them the same
// treatment.
export const fondoTema = (c: string): string => (oscuro ? aOscuro({ backgroundColor: c }).backgroundColor : c);

// Colored text that has to read (4.5:1) on `fondo`, a color already in the
// current theme: darker on a light background, lighter on a dark one, same
// hue. For small colored text on a tinted pill or card.
export function legible(color: string, fondo: string, minimo = 4.5): string {
  const c = leer(color);
  const f = leer(fondo);
  if (!c || !f || contraste({ ...c, a: 1 }, f) >= minimo) return color;
  const claro = luminancia(f) > 0.18;
  const { h, s, l } = aHsl(c);
  let nueva = l;
  let x = c;
  for (let i = 0; i < 100 && contraste({ ...x, a: 1 }, f) < minimo; i++) {
    nueva = claro ? Math.max(0, nueva - 0.01) : Math.min(1, nueva + 0.01);
    x = deHsl(h, s, nueva, 1);
  }
  return escribir(x);
}

if (oscuro) {
  const crear = StyleSheet.create;
  (StyleSheet as { create: typeof StyleSheet.create }).create = ((estilos: Record<string, any>) => {
    const salida: Record<string, any> = {};
    for (const [nombre, estilo] of Object.entries(estilos)) salida[nombre] = aOscuro(estilo);
    return crear(salida);
  }) as typeof StyleSheet.create;

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const html = document.documentElement;
      html.style.colorScheme = 'dark';
      html.style.backgroundColor = paletaOscura.bg;
      if (document.body) document.body.style.backgroundColor = paletaOscura.bg;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', paletaOscura.bg));
    } catch {
      // the page keeps its light frame; the app itself is dark
    }
  }
}
