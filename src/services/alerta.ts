// src/services/alerta.ts
// Botón de alerta · CERCA SIEMPRE: a report to RH from inside the app. It goes
// through the same public Apps Script action as the DashboardsOxxo web form
// (/alerta/, "enviarAlerta"), which mails RH's fixed recipients
// (ALERTA_DESTINATARIOS). Reports can be anonymous: unlike Actas, it never
// sends the session key or the employee number, only what the person typed.
import { ImagenNueva } from './notices';

// DashboardsOxxo js/config.js -> ADMIN_UPLOAD_URL.
const ALERTA_URL =
  'https://script.google.com/macros/s/AKfycbwe_RcnVRkZy9x1YcRuum4qdLucIWLTVsnTZcMvQDyobo6f3ot-YG0Lv00hYS-1XEg/exec';

// Same values, in the same order, as alerta/index.html and ALERTA_TIPOS in
// DashboardsOxxo apps-script/admin-upload.gs: the server rejects any other.
export const TIPOS_ALERTA = [
  { valor: 'Incapacidad', icono: require('../../assets/images/alerta/incapacidad.jpg') },
  { valor: 'Problemas con jefe directo', icono: require('../../assets/images/alerta/jefe-directo.jpg') },
  { valor: 'Reportar malas prácticas', icono: require('../../assets/images/alerta/malas-practicas.jpg') },
  { valor: 'Problemas de inventario, cobros o faltantes de efectivo', icono: require('../../assets/images/alerta/inventario.jpg') },
  { valor: 'Cambio de sucursal', icono: require('../../assets/images/alerta/cambio-sucursal.jpg') },
  { valor: 'Otro tema', icono: require('../../assets/images/alerta/otro-tema.jpg') },
] as const;

export const MAX_FOTOS_ALERTA = 3;
export const MAX_DESCRIPCION_ALERTA = 1500;

export type Alerta = {
  tipo: string;
  tienda: string;
  cr?: string;
  descripcion?: string;
  nombre?: string;
  telefono?: string;
  fotos?: ImagenNueva[];
};

export async function enviarAlerta(a: Alerta): Promise<void> {
  const cuerpo = JSON.stringify({
    action: 'enviarAlerta',
    tipo: a.tipo,
    tienda: a.tienda.trim(),
    cr: a.cr ?? '',
    descripcion: (a.descripcion ?? '').trim().slice(0, MAX_DESCRIPCION_ALERTA),
    nombre: (a.nombre ?? '').trim(),
    telefono: (a.telefono ?? '').trim(),
    // JPEG in Base64 (prepararImagen in services/notices.ts); the server
    // checks that each one really is a JPEG and at most 2 MB.
    evidencias: (a.fotos ?? []).slice(0, MAX_FOTOS_ALERTA).map((f) => f.data),
  });
  // text/plain avoids the CORS preflight Apps Script does not answer (web).
  const r = await fetch(ALERTA_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: cuerpo });
  const datos = await r.json().catch(() => null);
  if (!r.ok || !datos || datos.ok === false) throw new Error((datos && datos.error) || 'el servidor no respondió');
}
