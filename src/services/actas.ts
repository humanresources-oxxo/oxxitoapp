// src/services/actas.ts
// Actas y Formatos: who can use it, sending to RH and sharing the Word.
// Sending goes through the same public Apps Script action the DashboardsOxxo
// web form uses ("enviarActa"): it always mails RH's fixed recipients and logs
// the acta in RH's private register, so app and web actas land in one place.
import { ACTA_LOGO_BASE64 } from '../data/actaLogo';
import { leerLlave } from './sesion';
import { aBase64, ActaDatos, deBase64, docx, FirmaDoc, limpio, modelo, nombreArchivo, TIPOS, tipoDe } from '../utils/actaDocx';
import { compartirArchivo, MIME } from '../utils/compartir';

// DashboardsOxxo js/config.js -> ADMIN_UPLOAD_URL.
const ACTAS_URL =
  'https://script.google.com/macros/s/AKfycbwe_RcnVRkZy9x1YcRuum4qdLucIWLTVsnTZcMvQDyobo6f3ot-YG0Lv00hYS-1XEg/exec';

// Puestos (employees.puesto) that see Actas y Formatos, Estructura and the team
// view of Vacaciones. Matched without accents or case, as a prefix: "ASESOR
// TIENDA" also covers "ASESOR TIENDA CV".
export const PUESTOS_ACTAS = [
  'ASESOR TIENDA',
  'RESPONSABLE RECURSOS HUMANOS',
  'GERENTE PLAZA',
  'ANALISTA EXPERIENCIA COLABORADOR',
  'PRACTICANTE',
  // David, the union's representative (90000001, migration 31): full access.
  'SINDICATO',
];

const normalizar = (s?: string) =>
  limpio(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ');

// Asesores de Tienda (also "ASESOR TIENDA CV") only see their own stores in
// Estructura and in the team view of Vacaciones; the other puestos with access
// see the whole plaza.
export function soloSusTiendas(puesto?: string) {
  return normalizar(puesto).startsWith('ASESOR TIENDA');
}

export function puedeLevantarActas(puesto?: string) {
  const p = normalizar(puesto);
  return !!p && PUESTOS_ACTAS.some((permitido) => p.startsWith(normalizar(permitido)));
}

// Resumen (the Ficha de Plaza and its chatbot): the puestos above plus every
// office puesto, i.e. any puesto that is set and is not a store one (migration
// 57, puesto_ve_ficha; the ficha and the Apps Script check it again).
const PUESTOS_TIENDA = ['LIDER TIENDA', 'ENCARGADO TURNO', 'AYUDANTE TIENDA'];
export function veFicha(puesto?: string) {
  const p = normalizar(puesto);
  return puedeLevantarActas(puesto) || (!!p && !PUESTOS_TIENDA.some((t) => p.startsWith(t)));
}

// What each person sees. By default it comes from the puesto: the puestos
// above get the whole bundle, Resumen goes by veFicha. A person with a list
// of sections (accesos_especiales.secciones, migration 63) sees exactly
// those, whatever the puesto; the server checks the same list.
export type Accesos = {
  actas: boolean;
  estructura: boolean;
  cuota: boolean;
  cct: boolean;
  dilos: boolean;
  resumen: boolean;
  // Vacaciones of the whole team (one's own are for everyone).
  vacacionesEquipo: boolean;
  soloSusTiendas: boolean;
};
export const SIN_ACCESOS: Accesos = { actas: false, estructura: false, cuota: false, cct: false, dilos: false, resumen: false, vacacionesEquipo: false, soloSusTiendas: false };

export function accesosDe(puesto?: string, secciones?: string[] | null): Accesos {
  if (Array.isArray(secciones)) {
    const s = new Set(secciones);
    return {
      actas: s.has('actas'),
      estructura: s.has('estructura'),
      cuota: s.has('cuota'),
      cct: s.has('cct'),
      dilos: s.has('dilos'),
      resumen: s.has('resumen'),
      vacacionesEquipo: s.has('vacaciones'),
      soloSusTiendas: soloSusTiendas(puesto),
    };
  }
  const todo = puedeLevantarActas(puesto);
  return { actas: todo, estructura: todo, cuota: todo, cct: todo, dilos: todo, resumen: veFicha(puesto), vacacionesEquipo: todo, soloSusTiendas: soloSusTiendas(puesto) };
}

let logo: Uint8Array | null = null;
const logoActa = () => (logo ??= deBase64(ACTA_LOGO_BASE64));

export function generarWord(d: ActaDatos, firmas: FirmaDoc[]) {
  return docx(d, { logo: logoActa(), firmas });
}

// Native: writes the Word to the cache and opens the share sheet (WhatsApp,
// mail, Files, print...). Web: downloads it.
export async function compartirWord(d: ActaDatos, firmas: FirmaDoc[]) {
  await compartirArchivo(generarWord(d, firmas), nombreArchivo(d), MIME.docx);
}

export type RegistroActa = { ok?: boolean; error?: string; actasEnTienda?: number; actasTotal?: number; mismoTipo?: number };
export type EnvioActa = { enviadoA: string; registro: RegistroActa | null };

export async function enviarActa(d: ActaDatos, firmas: FirmaDoc[], { crTienda = '' } = {}): Promise<EnvioActa> {
  const tipo = TIPOS[tipoDe(d)];
  // With the session key the Apps Script (v65) signs the acta with who sends it.
  const llave = (await leerLlave()) ?? '';
  const cuerpo = JSON.stringify({
    action: 'enviarActa',
    llave,
    archivo: nombreArchivo(d),
    docx: aBase64(generarWord(d, firmas)),
    copia: limpio(d.copia),
    tipo: tipo.nombre,
    tienda: limpio(d.tienda),
    trabajador: limpio(d.trabajador),
    fecha: limpio(d.fecha),
    representante: limpio(tipo.campos.includes('representante') ? d.representante : d.participante1),
    // For RH's register (private Apps Script workbook).
    crTienda,
    numEmpleado: limpio(d.numEmpleado),
    puesto: limpio(d.puesto),
    fechaHechos: limpio(tipo.campos.includes('fechaHechos') ? d.fechaHechos : d.fecha),
    falta: limpio(d.falta),
    // For the register's "Firmas" column (the Word already has the signatures).
    firmantes: modelo(d).firmas.length,
    firmasPantalla: firmas.filter((f) => f && 'png' in f).length,
    firmasNegadas: firmas.filter((f) => f && 'negada' in f).length,
  });
  // text/plain avoids the CORS preflight Apps Script does not answer (web).
  const r = await fetch(ACTAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: cuerpo });
  const datos = await r.json().catch(() => null);
  if (!r.ok || !datos || datos.ok === false) {
    const motivo = (datos && datos.error) || 'el servidor no respondió';
    throw new Error(/no autorizado/i.test(motivo) ? 'el envío por correo aún no está activado en el Apps Script' : motivo);
  }
  return { enviadoA: datos.enviadoA || 'RH', registro: datos.registro || null };
}
