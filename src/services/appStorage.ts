// src/services/appStorage.ts
// Storage adapter backed by AsyncStorage — works on iOS/Android and web (it
// ships its own web implementation), so no platform branching is needed here.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const storageKeys = {
  onboardingDone: 'oxxito:onboardingDone',
  chatHistory: 'oxxito:chatHistory',
  // The chat conversation itself (ChatHomeScreen), so it survives a tab change.
  chatMessages: 'oxxito:chatMessages',
  noticeReadState: 'oxxito:noticeReadState',
  profilePrefs: 'oxxito:profilePrefs',
  session: 'oxxito:session',
  // Session key from iniciar_sesion (services/sesion.ts), apart from the
  // session object because several screens rewrite that one.
  sessionKey: 'oxxito:sessionKey',
  chatQuestionCount: 'oxxito:chatQuestionCount',
  actaDraft: 'oxxito:actaDraft',
  storeCatalog: 'oxxito:storeCatalog',
  vacationBalance: 'oxxito:vacationBalance',
  // Public key the phone subscribed to notifications with (avisosPush.ts).
  pushClave: 'oxxito:pushClave',
  // Last avisos and approved preguntas frecuentes, to show without signal.
  avisosGuardados: 'oxxito:avisosGuardados',
  faqGuardadas: 'oxxito:faqGuardadas',
  // Screens already counted today (services/uso.ts), so each counts once a day.
  usoHoy: 'oxxito:usoHoy',
  // The Avisos en tu celular card folded to one line, for the state it was
  // folded in (it opens again when that state changes).
  avisosCelularPlegado: 'oxxito:avisosCelularPlegado',
};

export async function getBoolean(key: string) {
  return (await AsyncStorage.getItem(key)) === 'true';
}

export async function setBoolean(key: string, value: boolean) {
  await AsyncStorage.setItem(key, value ? 'true' : 'false');
}

export async function getJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function setJson<T>(key: string, value: T) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeItem(key: string) {
  await AsyncStorage.removeItem(key);
}

// Logout: everything the app saved for this employee goes, so the next
// person on a shared phone starts clean (session, key, chat history and
// count, read avisos, acta draft, vacation balance, store catalog).
export async function borrarDatosLocales() {
  await AsyncStorage.multiRemove(Object.values(storageKeys));
}
