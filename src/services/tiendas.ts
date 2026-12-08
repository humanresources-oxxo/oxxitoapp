// src/services/tiendas.ts
// Store catalog (Catalogo_Asesores of DashboardsOxxo): store name, CR and its
// AT. Actas need it so they are sent with the store's CR, which is how RH's
// register groups actas by store (the web form sends it too); without the CR
// an app acta would show up as a separate store in the admin panel.
// Same sources as the web, in order: the live sheet through the Apps Script
// (leerDatos with the session key), then the catalog CSV the dashboards site
// publishes (served through this app's Worker), then the last copy saved on
// the phone.
import { Platform } from 'react-native';
import { getJson, setJson, storageKeys } from './appStorage';
import { leerDatos, parsearCsv } from './gviz';

// On the web the same path works on GitHub Pages and on Cloudflare (there
// worker/index.js passes /DashboardsOxxo/* to the dashboards site); native
// needs the full address.
const CSV_PATH = '/DashboardsOxxo/assets/catalogo_asesores.csv';
const CSV_URL = Platform.OS === 'web' ? CSV_PATH : 'https://conoxxo.plaza-oaxaca.workers.dev' + CSV_PATH;

export type Tienda = { tienda: string; cr: string; asesor: string };

const sinAcentos = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
export const normalizarCr = (v: unknown) => sinAcentos(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
// Same as normalizeCatalogTienda in DashboardsOxxo js/core.js: "OXXO Las Flores"
// and "Las Flores OAX" are the same store.
export function normalizarTienda(v: unknown) {
  return sinAcentos(v)
    .toUpperCase()
    .replace(/^OXXO\s+/, '')
    .replace(/^TIENDA\s+/, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s(OAX|VSA)$/, '');
}

// Mirrors validCatalogRow (web): drops headers, group rows and bad CRs.
function filaValida(asesor: string, tienda: string, cr: string) {
  const a = normalizarTienda(asesor);
  return !!a && !!normalizarTienda(tienda) && /^[A-Z0-9]{4,8}$/.test(normalizarCr(cr)) && !a.startsWith('ASESORES') && a !== 'ASESOR';
}

function aTiendas(valores: string[][]): Tienda[] {
  const filas = valores.length && valores[0].every((c) => String(c ?? '').trim() === '_buffer_') ? valores.slice(1) : valores;
  const enc = (filas[0] || []).map((h) => sinAcentos(h).trim().toUpperCase().replace(/[^A-Z0-9]+/g, ' '));
  const col = (fallback: number, ...alias: string[]) => {
    const i = enc.findIndex((h) => alias.includes(h));
    return i >= 0 ? i : fallback;
  };
  const iAsesor = col(0, 'ASESOR'), iTienda = col(1, 'TIENDA'), iCr = col(2, 'CR TIENDA', 'CR'), iActiva = col(-1, 'ACTIVA');
  const vistos = new Set<string>();
  return filas
    .slice(1)
    .map((r) => ({
      asesor: String(r[iAsesor] ?? '').trim(),
      tienda: String(r[iTienda] ?? '').trim(),
      cr: normalizarCr(r[iCr]),
      activa: iActiva >= 0 ? String(r[iActiva] ?? '').trim().toUpperCase() : '',
    }))
    .filter((t) => filaValida(t.asesor, t.tienda, t.cr) && !/^(NO|FALSE|FALSO|0|INACTIVA|INACTIVO|BAJA)$/.test(t.activa))
    .filter((t) => !vistos.has(t.cr) && !!vistos.add(t.cr))
    .map(({ tienda, cr, asesor }) => ({ tienda, cr, asesor }))
    .sort((a, b) => a.tienda.localeCompare(b.tienda, 'es'));
}

async function conTiempo(url: string, ms: number) {
  const control = new AbortController();
  const t = setTimeout(() => control.abort(), ms);
  try {
    const r = await fetch(url, { signal: control.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r;
  } finally {
    clearTimeout(t);
  }
}

// The live sheet, with the session key (the public readSheet is closed).
async function desdeHoja() {
  const { values } = await leerDatos({ hoja: 'Catalogo_Asesores', formato: 'valores' }, 12000);
  if (!Array.isArray(values)) throw new Error('respuesta inválida');
  return aTiendas(values as string[][]);
}
async function desdeCsv() {
  return aTiendas(parsearCsv(await (await conTiempo(CSV_URL, 8000)).text()));
}

let enMemoria: Promise<Tienda[]> | null = null;

// Never rejects: with no network and no saved copy it returns [] and the
// store is typed by hand (the acta is then registered without CR).
export function cargarTiendas(): Promise<Tienda[]> {
  enMemoria ??= (async () => {
    for (const fuente of [desdeHoja, desdeCsv]) {
      try {
        const tiendas = await fuente();
        if (tiendas.length) {
          setJson(storageKeys.storeCatalog, tiendas);
          return tiendas;
        }
      } catch {
        // next source
      }
    }
    enMemoria = null; // retry next time the screen opens
    return getJson<Tienda[]>(storageKeys.storeCatalog, []);
  })();
  return enMemoria;
}

// Catalog store for what was typed: the full name ("Centro VSA"), the CR
// ("501k9"), or the name without "OXXO" or the plaza suffix ("Oxxo Deportivo").
// Same rule as buscarTienda in DashboardsOxxo js/acta-administrativa.js. null
// when nothing matches or the text fits two stores (pick from the list).
export function buscarTienda(tiendas: Tienda[], texto?: string) {
  const n = normalizarTienda(texto);
  if (!n) return null;
  const unica = (lista: Tienda[]) => (new Set(lista.map((t) => t.cr)).size === 1 ? lista[0] : null);
  const completo = (v: unknown) => normalizarCr(sinAcentos(v).replace(/^\s*oxxo\s+/i, ''));
  const porNombre = tiendas.filter((t) => completo(t.tienda) === completo(texto));
  if (porNombre.length) return unica(porNombre);
  const cr = normalizarCr(texto);
  const porCr = tiendas.filter((t) => t.cr === cr);
  if (porCr.length) return unica(porCr);
  return unica(tiendas.filter((t) => normalizarTienda(t.tienda) === n));
}

// AT of a store per Catalogo_Asesores (by CR, else by name), as the
// dashboards correct the sheets' own Asesor column (resolveAsesor in js/core.js).
// '' when the store isn't in the catalog.
export function asesorDelCatalogo(tiendas: Tienda[], { cr, tienda }: { cr?: string; tienda?: string }) {
  const c = normalizarCr(cr);
  const n = normalizarTienda(tienda);
  const exacta = (c && tiendas.find((t) => t.cr === c)?.asesor) || (n && tiendas.find((t) => normalizarTienda(t.tienda) === n)?.asesor);
  if (exacta) return exacta;
  // Payroll reports cut store names at 25 characters ("OXXO SAN JOSE DEL PROGRES"):
  // a long name that starts exactly one catalog store is that store.
  if (String(tienda ?? '').trim().length < 25 || n.length < 12) return '';
  const inicio = tiendas.filter((t) => normalizarTienda(t.tienda).startsWith(n));
  return inicio.length === 1 ? inicio[0].asesor : '';
}

export function sugerirTiendas(tiendas: Tienda[], texto?: string, max = 6) {
  const n = normalizarTienda(texto);
  if (!n) return [];
  const cr = normalizarCr(texto);
  const empiezan = tiendas.filter((t) => normalizarTienda(t.tienda).startsWith(n) || t.cr.startsWith(cr));
  const contienen = tiendas.filter((t) => !empiezan.includes(t) && normalizarTienda(t.tienda).includes(n));
  return [...empiezan, ...contienen].slice(0, max);
}
