// src/utils/escalaTexto.ts
// Bigger text when the person turned it up on their phone.
//
// - Android (Chrome): the browser already zooms the whole page with the
//   system font size, so nothing is done here (it would be doubled).
// - iPhone / iPad (Safari, also installed on the home screen): Safari does not
//   pass the system text size (Dynamic Type) to web pages, except through the
//   `-apple-system-body` font. It is read once when the app opens (17 px is
//   the normal size) and every StyleSheet.create of the app scales its
//   fontSize and lineHeight by it, capped at 1.3 so the layout holds. Text
//   that is already big grows by the same points as 20 px text, not by the
//   same percentage. The bottom tab labels and the keypad digits keep their
//   size: they are sized to fit their space.
// - Native builds: React Native already follows the system size.
//
// It must be imported before any screen (index.ts), because the styles are
// created when each module loads.
import { Platform, StyleSheet } from 'react-native';

const NORMAL = 17;
const TOPE = 1.3;
const SIN_ESCALA = new Set(['tabLabel', 'tabLabelEstrecho', 'keyText']);

const limitar = (x: number) => (Number.isFinite(x) ? Math.min(TOPE, Math.max(1, Math.round(x * 100) / 100)) : 1);

function leerEscala(): number {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return 1;
  // Only for the automatic checks (scripts/e2e.mjs): simulates a size.
  const prueba = (globalThis as { __CONOXXO_ESCALA__?: unknown }).__CONOXXO_ESCALA__;
  if (typeof prueba === 'number') return limitar(prueba);
  try {
    if (!(typeof CSS !== 'undefined' && CSS.supports && CSS.supports('font', '-apple-system-body'))) return 1;
    const el = document.createElement('div');
    el.style.font = '-apple-system-body';
    el.style.position = 'absolute';
    el.style.visibility = 'hidden';
    document.documentElement.appendChild(el);
    const px = parseFloat(getComputedStyle(el).fontSize);
    el.remove();
    return limitar(px / NORMAL);
  } catch {
    return 1;
  }
}

export const escalaTexto = leerEscala();

export function escalarTamano(px: number, e = escalaTexto) {
  if (e === 1) return px;
  const nuevo = px <= 20 ? px * e : px + 20 * (e - 1);
  return Math.round(nuevo * 2) / 2;
}

if (escalaTexto !== 1) {
  const crear = StyleSheet.create;
  (StyleSheet as { create: typeof StyleSheet.create }).create = ((estilos: Record<string, any>) => {
    const salida: Record<string, any> = {};
    for (const [nombre, estilo] of Object.entries(estilos)) {
      if (!estilo || typeof estilo !== 'object' || SIN_ESCALA.has(nombre) || typeof estilo.fontSize !== 'number') {
        salida[nombre] = estilo;
        continue;
      }
      const tam = escalarTamano(estilo.fontSize);
      salida[nombre] = {
        ...estilo,
        fontSize: tam,
        ...(typeof estilo.lineHeight === 'number' ? { lineHeight: Math.round((estilo.lineHeight * tam) / estilo.fontSize) } : null),
      };
    }
    return crear(salida);
  }) as typeof StyleSheet.create;
}
