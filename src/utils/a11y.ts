// src/utils/a11y.ts
// react-native-web (0.21) ignores accessibilityState: on the web every state
// has to go as an aria-* prop, or VoiceOver never says what is selected. React
// Native types aria-checked, aria-selected, aria-expanded and aria-disabled, so
// those go straight on the component. aria-pressed (a button that stays on: a
// chip, a filter) is only typed on the web, so it goes through this helper.
import { Platform } from 'react-native';

export function presionado(activo: boolean): object {
  return Platform.OS === 'web' ? { 'aria-pressed': activo } : { accessibilityState: { selected: activo } };
}

// The step of a wizard the person is on (Actas): aria-current="step".
export function pasoActual(si: boolean): object {
  return Platform.OS === 'web' ? (si ? { 'aria-current': 'step' } : {}) : { accessibilityState: { selected: si } };
}
