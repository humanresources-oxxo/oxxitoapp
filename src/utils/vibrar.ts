// src/utils/vibrar.ts
// A short vibration that confirms an action: sending a question, completing
// the PIN, voting ('toque' / 'exito'), or a wrong PIN ('error').
//
// - Android (Chrome): navigator.vibrate, a few milliseconds.
// - iPhone (Safari 18 or newer): web pages cannot vibrate; the only haptic
//   Safari gives a page is the one of its native switch (<input switch>), so a
//   hidden one is tapped. It only works right after a tap of the person, and
//   it follows the phone's own "System Haptics" setting.
// - Anywhere else (computer, older iPhone, native build) it does nothing.
// It never throws: a vibration is never worth an error.
import { Platform } from 'react-native';

export type Vibracion = 'toque' | 'exito' | 'error';

const PATRON: Record<Vibracion, number | number[]> = { toque: 10, exito: [12, 70, 12], error: [35, 60, 35] };

function esIphone() {
  const n = navigator as Navigator & { maxTouchPoints?: number };
  return /iP(hone|ad|od)/.test(n.userAgent) || (n.platform === 'MacIntel' && (n.maxTouchPoints ?? 0) > 1);
}

function interruptorIphone() {
  const etiqueta = document.createElement('label');
  etiqueta.setAttribute('aria-hidden', 'true');
  etiqueta.style.display = 'none';
  const interruptor = document.createElement('input');
  interruptor.type = 'checkbox';
  interruptor.setAttribute('switch', '');
  interruptor.tabIndex = -1;
  etiqueta.appendChild(interruptor);
  document.head.appendChild(etiqueta);
  etiqueta.click();
  etiqueta.remove();
}

export function vibrar(tipo: Vibracion = 'toque') {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATRON[tipo]);
      return;
    }
    if (typeof document !== 'undefined' && esIphone()) {
      interruptorIphone();
      if (tipo === 'error') setTimeout(interruptorIphone, 110);
    }
  } catch {
    // nothing: no vibration
  }
}
