// src/theme/tokens.ts
// Design tokens — single source of truth, ported from oxxito.css (design handoff).
// Conoxxo palette: red, yellow and blue taken from the Conoxxo logo.
// In dark mode (theme/tema.ts) the neutrals swap for the dark palette.
import { fondoTema, legible, oscuro, paletaOscura } from './tema';

export { fondoTema, legible, oscuro };

const claros = {
  oxRed: '#E30613',
  oxRedDark: '#B5000F',
  oxOrange: '#F6B800', // logo yellow (kept the old name; used as accent)
  oxGold: '#F6B800',
  oxBlue: '#005AAE',
  ink: '#241A17',
  ink2: '#6E605B',
  // 4.7:1 on bg: dates, hints and placeholders must stay readable in a bright store.
  ink3: '#7A6C66',
  // Only for the hint inside an empty field, so it is not mistaken for a value.
  placeholder: '#A2948D',
  bg: '#FFFFFF',
  card: '#FFFFFF',
  line: '#EFE5DE',
  line2: '#E6D9D0',
  cream: '#FCEFE0',
  field: '#F5EEE8',
  ok: '#1F7F54',
  // Red for small text written by hand (an active label, a count): the logo
  // red in light mode; a lighter red in dark mode, 4.5:1 on the dark cards.
  rojoTexto: '#E30613',
  white: '#FFFFFF',
  // Backdrop behind sheets and dialogs.
  velo: 'rgba(36,26,23,.5)',
};

export const colors: typeof claros = oscuro ? { ...claros, ...paletaOscura } : claros;

// Gradient stop arrays for expo-linear-gradient (colors, locations, angle handled via start/end points)
export const gradients = {
  // Logo red, a little deeper at the start and warmer at the end.
  oxGrad: {
    colors: ['#C8000F', '#E30613', '#E8301F'] as const,
    locations: [0, 0.52, 1] as const,
    start: { x: 0.1, y: 0 },
    end: { x: 0.85, y: 1 },
  },
  // Welcome hero (same reds, near identical angle)
  oxGradHero: {
    colors: ['#C8000F', '#E30613', '#E8301F'] as const,
    locations: [0, 0.5, 1] as const,
    start: { x: 0.08, y: 0 },
    end: { x: 0.86, y: 1 },
  },
  oxGradSoft: {
    colors: oscuro ? (['#2E201D', '#3A2521'] as const) : (['#FFF3EF', '#FFE5DE'] as const),
    start: { x: 0.1, y: 0 },
    end: { x: 0.85, y: 1 },
  },
  // category accent gradients (icons)
  blue: { colors: ['#005AAE', '#1F6FC2'] as const, start: { x: 0.1, y: 0 }, end: { x: 0.85, y: 1 } },
  green: { colors: ['#1F7F54', '#2A9463'] as const, start: { x: 0.1, y: 0 }, end: { x: 0.85, y: 1 } },
  purple: { colors: ['#7A3FCB', '#8F5BDC'] as const, start: { x: 0.1, y: 0 }, end: { x: 0.85, y: 1 } },
  dark: { colors: ['#34324A', '#5A5570'] as const, start: { x: 0.1, y: 0 }, end: { x: 0.85, y: 1 } },
  alertRed: { colors: ['#E0453B', '#FF6A4D'] as const, start: { x: 0.1, y: 0 }, end: { x: 0.85, y: 1 } },
  // Splash background: light, so the logo's red sign stands out.
  splash: {
    // Lilac to peach, like the background of the Conasim emblem image.
    colors: oscuro ? (['#1E1719', '#221816', '#2A1812'] as const) : (['#F1E8F0', '#F8EEEC', '#FDEBDD'] as const),
    locations: [0, 0.5, 1] as const,
    start: { x: 0.35, y: 0 },
    end: { x: 0.65, y: 1 },
  },
};

// Text colour of each category accent (same family as gradients[accent]).
// Lighter in dark mode so the text keeps 4.5:1 on the dark card.
export const acento = oscuro
  ? { oxGrad: '#FF6B72', blue: '#7DB3F2', green: '#5CCB95', purple: '#B897F2', dark: colors.ink2 }
  : { oxGrad: colors.oxRed, blue: colors.oxBlue, green: colors.ok, purple: '#7A3FCB', dark: colors.ink2 };

export const radii = {
  sm: 12,
  md: 14,
  lg: 16,
  xl: 18,
  xxl: 20,
  pill: 999,
  hero: 40, // hero bottom corners
  sheet: 30,
};

export const fontFamily = {
  regular: 'PlusJakartaSans_500Medium',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  // Rounded display face for titles, big numbers and the main button; body text stays in Plus Jakarta.
  titulo: 'Fredoka_700Bold',
  // The Conasim name on its own (Splash and Bienvenida).
  marca: 'Outfit_700Bold',
};

export const type = {
  // Display/title 27-44px / 800 / letter-spacing -.02em
  display: { fontFamily: fontFamily.titulo, fontSize: 31, letterSpacing: -0.2, lineHeight: 34 },
  title: { fontFamily: fontFamily.titulo, fontSize: 29, letterSpacing: -0.2, lineHeight: 31 },
  // Section eyebrow 12-13px / 700 / uppercase / letter-spacing .07-.1em
  eyebrow: { fontFamily: fontFamily.bold, fontSize: 13, letterSpacing: 1.1, textTransform: 'uppercase' as const },
  eyebrowSm: { fontFamily: fontFamily.bold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase' as const },
  // Body 14-15px / 500 / line-height ~1.5
  body: { fontFamily: fontFamily.medium, fontSize: 15.5, lineHeight: 23 },
  bodySm: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 21 },
  // Caption/meta 11.5-12.5px
  caption: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: fontFamily.bold, fontSize: 13.5 },
  button: { fontFamily: fontFamily.titulo, fontSize: 17.5, letterSpacing: 0.2 },
};

export const shadows = {
  card: {
    shadowColor: oscuro ? 'rgba(0,0,0,1)' : 'rgba(36,26,23,1)',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  button: {
    shadowColor: 'rgba(227,6,19,1)',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  hero: {
    shadowColor: 'rgba(227,6,19,1)',
    shadowOpacity: 0.55,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 20 },
    elevation: 10,
  },
  chip: {
    shadowColor: 'rgba(120,30,8,1)',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  sheet: {
    shadowColor: 'rgba(0,0,0,1)',
    shadowOpacity: 0.25,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: -10 },
    elevation: 12,
  },
};

// Frosted glass: translucent white with a bright rim. For what floats over
// the page (tab bar, headers, pills); long text stays on solid cards.
export const vidrio = oscuro
  ? { backgroundColor: 'rgba(34,28,26,.78)', borderWidth: 1, borderColor: 'rgba(255,240,232,.09)' }
  : { backgroundColor: 'rgba(255,255,255,.72)', borderWidth: 1, borderColor: 'rgba(36,26,23,.07)' };
// The soft shadow under a glass piece.
export const sombraVidrio = { shadowColor: oscuro ? 'rgba(0,0,0,1)' : 'rgba(120,60,20,1)', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4 };

// Sheets and bubbles are solid: text behind them must not show through.
export const solida = { backgroundColor: colors.card, borderColor: colors.line };

// The web app on a tablet or a computer stays a centered column.
export const anchoMaximo = 560;

// A bottom sheet: solid, and no wider than the column.
export const hoja = { ...solida, width: '100%' as const, maxWidth: anchoMaximo, alignSelf: 'center' as const };
