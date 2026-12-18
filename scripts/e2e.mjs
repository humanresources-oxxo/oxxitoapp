// scripts/e2e.mjs
// Walks through the main screens of the built web app (dist/) in an emulated
// iPhone before anything is published (.github/workflows/revisar.yml). Every
// call to Supabase and to the Worker is answered here with fixed data: no
// network, no real session, nothing is written anywhere.
//
// Usage: npm run build:cloudflare && npm run e2e
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { chromium, devices } from 'playwright';

const DIST = path.resolve('dist');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

// Static server with the single-page fallback, like Cloudflare.
const servidor = http.createServer(async (req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let archivo = path.join(DIST, ruta);
  if (!archivo.startsWith(DIST)) return res.writeHead(403).end();
  try {
    if ((await stat(archivo)).isDirectory()) archivo = path.join(archivo, 'index.html');
  } catch {
    archivo = path.join(DIST, 'index.html');
  }
  try {
    const cuerpo = await readFile(archivo);
    res.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] || 'application/octet-stream' }).end(cuerpo);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${servidor.address().port}/`;

const ARTICULO = { id: 21, article: 'Artículo 21', number: 21, body: 'La Empresa otorgará diez minutos como tiempo máximo para registrar su ingreso.' };
const FAQ = [
  { id: 1, articulo: 21, pregunta: '¿Cuántos minutos de tolerancia tengo?', respuesta: 'Diez minutos. (Art. 21)' },
  { id: 2, articulo: 36, pregunta: '¿Con cuánta anticipación pido un permiso?', respuesta: '48 horas. (Art. 36)' },
  { id: 3, articulo: 85, pregunta: '¿Me pueden cambiar de tienda?', respuesta: 'Sí, con 24 horas de aviso. (Art. 85)' },
];
const AVISOS = [{ id: '11111111-1111-1111-1111-111111111111', title: 'Cambio de horario', body: 'Desde el lunes', kind: 'schedule', priority: false, published_at: new Date().toISOString(), imagenes: [] }];
const DIRECTORIO = [{ id: '1', name: null, area: 'Recursos Humanos', role: 'Recepción de RH', phone: '9511234567', schedule: 'L-V 9-18', tags: ['recepcion'], urgent: true }];

const fallas = [];
const revisar = (nombre, ok, detalle = '') => {
  if (!ok) fallas.push(`${nombre}${detalle ? `: ${detalle}` : ''}`);
};

// PW_CHROMIUM: a Chromium already installed (when it is not the one this
// Playwright version downloads, e.g. in a dev container).
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});

async function abrir({ puesto, sesion = true, sinRed = false, celular = 'iPhone 13', escala = 0, tema = 'light', catalogo = '', secciones = null }) {
  const ctx = await browser.newContext({ ...devices[celular], colorScheme: tema });
  await ctx.addInitScript(
    ({ puesto, sesion, escala }) => {
      // Simulates the iPhone text size turned up (src/utils/escalaTexto.ts).
      if (escala) globalThis.__CONOXXO_ESCALA__ = escala;
      if (sessionStorage.getItem('e2e')) return;
      sessionStorage.setItem('e2e', '1');
      localStorage.setItem('oxxito:onboardingDone', 'true');
      if (sesion) {
        localStorage.setItem('oxxito:session', JSON.stringify({ numeroEmpleado: '5843652', nombre: 'Prueba', puesto }));
        localStorage.setItem('oxxito:sessionKey', JSON.stringify('a'.repeat(64)));
      }
    },
    { puesto, sesion, escala }
  );
  const llamadas = [];
  const estado = { sinRed };
  await ctx.route('**/*', async (route) => {
    const url = route.request().url();
    // Store catalog CSV (src/services/tiendas.ts) when a test needs one.
    if (catalogo && url.includes('/catalogo_asesores.csv')) return route.fulfill({ contentType: 'text/csv', body: catalogo });
    if (url.startsWith(BASE)) return route.continue();
    const rpc = url.match(/\/rest\/v1\/rpc\/([a-z_]+)/);
    if (rpc) {
      const fn = rpc[1];
      llamadas.push({ fn, body: route.request().postDataJSON() });
      if (estado.sinRed && fn !== 'sesion_mi_perfil') return route.abort('internetdisconnected');
      const r = {
        sesion_mi_perfil: { estado: 'ok', numero: '5843652', nombre: 'Prueba', tienda: 'Oficina', plaza: 'Oaxaca', asesor: '', puesto, created_at: null, secciones },
        acceso_empleado: [{ primer_nombre: 'Prueba', has_pin: true, pide_fecha: false }],
        sesion_buscar_reglamento: [ARTICULO],
        sesion_faq_aprobadas: FAQ,
        sesion_avisos: AVISOS,
        sesion_directorio: DIRECTORIO,
        contacto_recuperar_pin: [{ name: 'Recepción de RH', phone: '+529511234567' }],
        sesion_uso_registrar: 'ok',
        sesion_chat_votar: 'ok',
      }[fn];
      return route.fulfill({ json: r === undefined ? [] : r });
    }
    if (url.includes('/api/push/clave')) return route.fulfill({ status: 503, json: { ok: false, error: 'push_no_configurado' } });
    if (url.includes('/api/')) return route.fulfill({ status: 401, json: { ok: false, error: 'sesion_conoxxo' } });
    return route.abort();
  });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message.slice(0, 160)));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  return { ctx, page, errores, llamadas, estado };
}

const texto = (page) => page.evaluate(() => document.body.innerText);
const ancho = (page) => page.evaluate(() => document.documentElement.scrollWidth);
const pestaña = async (page, nombre) => {
  await page.getByText(nombre, { exact: true }).last().click();
  await page.waitForTimeout(700);
};

// 1. Office puesto: Inicio, tabs, chat with vote and WhatsApp to RH.
{
  const { ctx, page, errores, llamadas } = await abrir({ puesto: 'PRACTICANTE' });
  const inicio = await texto(page);
  revisar('oficina ve Resumen de plaza', inicio.includes('Resumen de plaza'));
  revisar('oficina ve Actas', inicio.includes('Actas y formatos'));
  revisar('oficina ve el Botón de alerta', inicio.includes('¿Necesitas ayuda?'));
  for (const [tab, titulo] of [['Avisos', 'Cambio de horario'], ['Directorio', 'Recepción de RH'], ['Perfil', 'Prueba'], ['Chat', 'Asistente']]) {
    await pestaña(page, tab);
    const t = await texto(page);
    revisar(`pestaña ${tab}`, t.includes(titulo), `no se ve "${titulo}"`);
    revisar(`pestaña ${tab} sin desborde`, (await ancho(page)) <= 391);
  }
  revisar('directorio sin nombres', !/\bnull\b|undefined/.test(await texto(page)));
  const campo = page.getByPlaceholder(/^Pregunta/).first();
  revisar('campo del chat de 16 px', parseFloat(await campo.evaluate((e) => getComputedStyle(e).fontSize)) >= 16);
  revisar('sugerencias antes de preguntar', (await page.getByRole('button', { name: /^¿/ }).count()) > 0);
  await campo.fill('cuando es retardo');
  await campo.press('Enter');
  try {
    await page.getByText(/diez minutos/).first().waitFor({ timeout: 10000 });
  } catch {
    revisar('el chat contesta', false);
  }
  revisar('sugerencias ocultas después', (await page.getByRole('button', { name: /^¿/ }).count()) === 0);
  await page.getByText('👎 No').first().click();
  await page.waitForTimeout(400);
  revisar('voto con artículo', llamadas.some((l) => l.fn === 'sesion_chat_votar' && l.body.p_articulo === 21 && l.body.p_voto === -1));
  revisar('botón Preguntar a RH tras el No', (await page.getByText('Preguntar a RH por WhatsApp').count()) > 0);
  revisar('uso registrado', llamadas.some((l) => l.fn === 'sesion_uso_registrar'));
  revisar('oficina sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 2. Store staff (no puesto): no management screens.
{
  const { ctx, page, errores } = await abrir({ puesto: null });
  const t = await texto(page);
  revisar('tienda no ve Resumen', !t.includes('Resumen de plaza'));
  revisar('tienda no ve Actas', !t.includes('Actas y formatos'));
  revisar('tienda ve el Botón de alerta', t.includes('¿Necesitas ayuda?'));
  revisar('tienda sin desborde', (await ancho(page)) <= 391);
  revisar('tienda sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 2a. Access by person (migration 63): a Recepcionista with her own list sees
// exactly those tiles, not the whole bundle of the management puestos.
{
  const { ctx, page, errores } = await abrir({ puesto: 'RECEPCIONISTA', secciones: ['actas', 'estructura', 'vacaciones', 'resumen'] });
  await page.waitForFunction(() => document.body.innerText.includes('Actas y formatos'), null, { timeout: 15000 }).catch(() => {});
  const t = await texto(page);
  for (const si of ['Resumen de plaza', 'Actas y formatos', 'Estructura', 'vacaciones']) revisar(`lista propia ve ${si}`, t.includes(si));
  for (const no of ['Cuota sindical', 'Contratos colectivos', 'Casos DILOS']) revisar(`lista propia no ve ${no}`, !t.includes(no));
  revisar('lista propia sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}
{
  // Same puesto without a list: as before (Resumen, no Actas).
  const { ctx, page, errores } = await abrir({ puesto: 'RECEPCIONISTA' });
  await page.waitForTimeout(1500);
  const t = await texto(page);
  revisar('recepcionista sin lista ve Resumen', t.includes('Resumen de plaza'));
  revisar('recepcionista sin lista no ve Actas', !t.includes('Actas y formatos'));
  revisar('recepcionista sin lista sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 2b. Botón de alerta: the report screen, from Inicio to "Reporte enviado".
// The Apps Script is answered here: nothing is mailed.
{
  const catalogo = 'ASESOR,TIENDA,CR TIENDA,Region,Plaza,Zona,ACTIVA\nAsesora Uno,Centro OAX,50AAA,TABASCO,Oaxaca,,SI\nAsesor Dos,Centro VSA,50BBB,TABASCO,Oaxaca,,SI\n';
  const { ctx, page, errores } = await abrir({ puesto: null, catalogo });
  const enviados = [];
  await ctx.route('https://script.google.com/**', (route) => {
    const cuerpo = JSON.parse(route.request().postData() || '{}');
    if (cuerpo.action !== 'enviarAlerta') return route.fallback();
    enviados.push(cuerpo);
    return route.fulfill({ json: { ok: true } });
  });
  await page.getByText('¿Necesitas ayuda?').first().click();
  const abierta = await page.getByText('¿Qué quieres reportar?').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  revisar('alerta: abre su pantalla', abierta);
  if (abierta) {
    revisar('alerta: sin desborde', (await ancho(page)) <= 391);
    await page.getByText('Enviar reporte', { exact: true }).click();
    revisar('alerta: pide el tema', (await page.getByText('Elige qué quieres reportar.').count()) > 0);
    await page.getByText('Incapacidad', { exact: true }).click();
    await page.getByLabel('Tienda', { exact: true }).fill('centro');
    await page.getByText('Centro OAX', { exact: true }).click();
    await page.getByLabel('Descripción').fill('Prueba de reporte');
    await page.getByText('Enviar reporte', { exact: true }).click();
    revisar('alerta: pide el nombre', (await page.getByText('Escribe tu nombre.').count()) > 0 && !enviados.length);
    await page.getByText('Poner mi nombre', { exact: true }).click();
    await page.getByText('Enviar reporte', { exact: true }).click();
    revisar('alerta: pide el teléfono', (await page.getByText('Escribe tu teléfono a 10 dígitos.').count()) > 0 && !enviados.length);
    await page.getByLabel('Teléfono').fill('951 123 4567');
    await page.getByText('Enviar reporte', { exact: true }).click();
    const listo = await page.getByText('Reporte enviado').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    revisar('alerta: se envía', listo && enviados.length === 1);
    const e = enviados[0] || {};
    revisar('alerta: datos del reporte', e.action === 'enviarAlerta' && e.tipo === 'Incapacidad' && e.tienda === 'Centro OAX' && e.cr === '50AAA' && e.descripcion === 'Prueba de reporte', JSON.stringify(e));
    revisar('alerta: nombre y teléfono, sin llave ni número de empleado', e.nombre === 'Prueba' && e.telefono === '951 123 4567' && !('llave' in e) && !JSON.stringify(e).includes('5843652'), JSON.stringify(e));
  }
  revisar('alerta sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 3. No session: welcome screen.
{
  const { ctx, page, errores } = await abrir({ puesto: null, sesion: false });
  // The welcome screen animates in: its button appears after a moment.
  const bienvenida = await page.getByText('Comenzar').first().waitFor({ timeout: 10000 }).then(() => true, () => false);
  revisar('sin sesión muestra la bienvenida', bienvenida && !(await texto(page)).includes('Gestión'));
  revisar('bienvenida sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 4. Without signal: saved avisos and preguntas frecuentes.
{
  const { ctx, page, errores, estado } = await abrir({ puesto: null });
  await pestaña(page, 'Avisos');
  await pestaña(page, 'Chat');
  await pestaña(page, 'Inicio');
  estado.sinRed = true;
  await pestaña(page, 'Avisos');
  const t = await texto(page);
  revisar('avisos sin señal: aviso guardado', t.includes('Cambio de horario') && t.includes('Sin conexión'));
  await pestaña(page, 'Chat');
  const campo = page.getByPlaceholder(/^Pregunta/).first();
  await campo.fill('cuantos minutos de tolerancia tengo');
  await campo.press('Enter');
  await page.waitForTimeout(2000);
  revisar('chat sin señal: pregunta guardada', (await texto(page)).includes('Diez minutos. (Art. 21)'));
  revisar('sin señal sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 4b. A conversation saved before the rename: the greeting shows the new
// name and the rest of the conversation stays.
{
  const { ctx, page, errores } = await abrir({ puesto: null });
  await page.evaluate(() => localStorage.setItem('oxxito:chatMessages', JSON.stringify([
    { id: 'welcome', role: 'assistant', text: 'Hola, soy el asistente de Conoxxo. Pregúntame sobre el reglamento.' },
    { id: 'u1', role: 'user', text: 'pregunta de antes' },
  ])));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await pestaña(page, 'Chat');
  const t = await texto(page);
  revisar('chat guardado: saludo con el nombre nuevo', t.includes('asistente de Conasim') && !t.includes('Conoxxo'));
  revisar('chat guardado: conserva la conversación', t.includes('pregunta de antes'));
  revisar('chat guardado sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 5. Small phone (iPhone SE), normal text and text at 130%: the 0 key of the
// login keypad is not covered by the Continuar button (most employee numbers
// have a 0) and the title "Inicia sesión" is in sight.
for (const escala of [0, 1.3]) {
  const nombre = escala ? 'celular chico con letra grande' : 'celular chico';
  const ctx = await browser.newContext({ ...devices['iPhone SE'] });
  if (escala) await ctx.addInitScript((e) => { globalThis.__CONOXXO_ESCALA__ = e; }, escala);
  await ctx.route('**/*', (route) => (route.request().url().startsWith(BASE) ? route.continue() : route.fulfill({ json: [] })));
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message.slice(0, 160)));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const boton = await page.getByText('Comenzar').first().waitFor({ timeout: 10000 }).then(() => true, () => false);
  if (boton) {
    await page.getByText('Comenzar').first().click();
    await page.waitForTimeout(800);
    const libre = await page.evaluate(() => {
      const ceros = [...document.querySelectorAll('div')].filter((d) => d.childElementCount === 0 && d.textContent.trim() === '0');
      const k = ceros[ceros.length - 1];
      if (!k) return false;
      const r = k.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!el && el.textContent.trim() === '0';
    });
    revisar(`${nombre}: la tecla 0 no queda tapada`, libre);
    const titulo = await page.evaluate(() => {
      const t = [...document.querySelectorAll('div')].find((d) => d.childElementCount === 0 && d.textContent.trim() === 'Inicia sesión');
      if (!t) return false;
      const r = t.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + 8, r.top + r.height / 2);
      return r.top >= 0 && !!el && el.textContent.trim() === 'Inicia sesión';
    });
    revisar(`${nombre}: el título del login se ve`, titulo);
  } else revisar(`${nombre}: bienvenida`, false);
  revisar(`${nombre} sin errores`, !errores.length, errores.join(' | '));
  await ctx.close();
}

// 6. Text at 130% on a small phone, office puesto: no screen spills sideways,
// and Avisos has the floating "Nuevo aviso" button above the tab bar.
{
  const { ctx, page, errores } = await abrir({ puesto: 'PRACTICANTE', celular: 'iPhone SE', escala: 1.3 });
  for (const t of ['Inicio', 'Chat', 'Avisos', 'Directorio', 'Perfil']) {
    if (t !== 'Inicio') await pestaña(page, t);
    revisar(`letra grande: ${t} sin desbordar`, (await ancho(page)) <= 320, `ancho ${await ancho(page)}`);
    if (t === 'Avisos') {
      const caja = await page.getByRole('button', { name: 'Nuevo aviso' }).boundingBox().catch(() => null);
      revisar('Avisos: botón flotante Nuevo aviso', !!caja && caja.height >= 44 && caja.y + caja.height < 568 - 80, JSON.stringify(caja));
    }
  }
  revisar('letra grande sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 7. Dark mode (phone in dark): dark page, light text, and Perfil →
// Apariencia → Claro reopens the app light.
{
  const { ctx, page, errores } = await abrir({ puesto: 'PRACTICANTE', tema: 'dark' });
  const fondo = () =>
    page.evaluate(() => {
      const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const t = [...document.querySelectorAll('div')].find((d) => d.childElementCount === 0 && d.textContent.trim() === 'Para ti');
      return { fondo: lum(getComputedStyle(document.documentElement).backgroundColor), texto: t ? lum(getComputedStyle(t).color) : -1 };
    });
  const oscuro = await fondo();
  revisar('modo oscuro: fondo oscuro y texto claro', oscuro.fondo < 0.05 && oscuro.texto > 0.6, JSON.stringify(oscuro));
  await pestaña(page, 'Perfil');
  await page.getByRole('radio', { name: 'Claro' }).click();
  await page.waitForLoadState('load');
  await page.waitForTimeout(1500);
  const claro = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  revisar('modo oscuro: Apariencia → Claro', !/^rgb\(21, 17, 15\)/.test(claro) && (await page.evaluate(() => localStorage.getItem('oxxito:tema'))) === 'claro', claro);
  revisar('modo oscuro sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 8. Actas: the store comes from the catalog. A name without "OXXO" or plaza
// suffix, or the CR, becomes the catalog store; a store that is not there
// stops the Word until one is picked from the list.
{
  const catalogo = 'ASESOR,TIENDA,CR TIENDA,Region,Plaza,Zona,ACTIVA\nAsesora Uno,Deportivo OAX,501K9,TABASCO,Oaxaca,,SI\nAsesora Uno,Centro OAX,50AAA,TABASCO,Oaxaca,,SI\nAsesor Dos,Centro VSA,50BBB,TABASCO,Oaxaca,,SI\n';
  const { ctx, page, errores } = await abrir({ puesto: 'PRACTICANTE', catalogo });
  await page.getByText('Actas y formatos').first().click();
  await page.waitForTimeout(900);
  await page.getByText(/^Siguiente: Lugar y fecha/).first().click();
  await page.waitForTimeout(500);
  const tienda = page.getByLabel('Tienda (OXXO)');
  const escribir = async (v) => {
    await tienda.fill(v);
    await tienda.blur();
    await page.waitForTimeout(400);
    return { valor: await tienda.inputValue(), t: await texto(page) };
  };
  let r = await escribir('501k9');
  revisar('actas: el CR queda como la tienda del catálogo', r.valor === 'Deportivo OAX' && r.t.includes('CR 501K9 · AT Asesora Uno'), r.valor);
  r = await escribir('Oxxo Deportivo');
  revisar('actas: sin sufijo de plaza también', r.valor === 'Deportivo OAX', r.valor);
  r = await escribir('Centro');
  revisar('actas: dos tiendas con el mismo nombre se eligen de la lista', r.valor === 'Centro' && r.t.includes('Centro VSA') && r.t.includes('Centro OAX'), r.valor);
  r = await escribir('Tienda inventada');
  revisar('actas: tienda fuera del catálogo se marca', r.t.includes('Esa tienda no está en la lista') && r.t.includes('tienda de la lista'));
  revisar('actas sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

// 9. Estructura with the Plantilla con Demográficos: the phone shows next to
// each person in a store, and "Ingresos" lists who joined in the last 7 days
// (name, store, AT, phone). The Apps Script is answered here.
{
  const dia = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const d1 = [
    'Plaza,Unidad org,CR TIENDA,Asesor,ID posiciones,Descripcion de Posicion,Status ocupacion,Empleados,Fecha,Mes',
    'Oaxaca,Centro OAX,50AAA,Asesora Uno,1,LIDER TIENDA,Ocupado,Ana Pérez López,,nov-26',
    'Oaxaca,Centro OAX,50AAA,Asesora Uno,2,AYUDANTE TIENDA,Ocupado,Luis Gómez Ruiz,,nov-26',
    'Oaxaca,Centro OAX,50AAA,Asesora Uno,3,AYUDANTE TIENDA,Vacante,,2026-11-02,nov-26',
  ].join('\n');
  const plantilla = [
    'Region,Plaza,Asesor,CR de tienda,Tienda,Nº personal,Empleados,Puesto Homologado,HC Operativos,Fecha Antiguedad,Sexo,Edad,Mes Cumple,Semana,Telefono,Ingreso',
    `TABASCO,Oaxaca,Asesora Uno,50AAA,Centro OAX,101,Ana Pérez López,Lider,Dentro de Tienda,2020-01-10,F,30,3,SEM 50,9511112233,2020-01-10`,
    `TABASCO,Oaxaca,Asesora Uno,50AAA,Centro OAX,102,Luis Gómez Ruiz,Ayudante Tienda,Dentro de Tienda,${dia(3)},M,20,5,SEM 50,9514445566,${dia(3)}`,
    `TABASCO,Oaxaca,Asesor Dos,50BBB,Centro VSA,103,Rosa Díaz Cruz,Ayudante Tienda,Dentro de Tienda,${dia(30)},F,22,7,SEM 50,9517778899,${dia(30)}`,
  ].join('\n');
  const { ctx, page, errores } = await abrir({ puesto: 'RECEPCIONISTA', secciones: ['estructura'] });
  await ctx.route('https://script.google.com/**', (route) => {
    const { action, hoja } = JSON.parse(route.request().postData() || '{}');
    if (action !== 'leerDatos') return route.fallback();
    const csv = { Dashboard_1_Diario: d1, Plantilla_Demograficos: plantilla }[hoja];
    return route.fulfill({ json: csv ? { ok: true, csv } : { ok: false, error: 'hoja no encontrada' } });
  });
  await page.getByText('Estructura', { exact: true }).first().click();
  const abierta = await page.getByText('Centro OAX').first().waitFor({ timeout: 10000 }).then(() => true, () => false);
  revisar('estructura: abre con la tienda', abierta);
  if (abierta) {
    await page.getByText('Centro OAX').first().click();
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Ocupadas', exact: true }).last().click();
    await page.waitForTimeout(400);
    revisar('estructura: teléfono en el detalle de la tienda', (await page.getByRole('link', { name: /Llamar a Ana Pérez López, 951 111 2233/ }).count()) > 0);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const cerrar = page.getByRole('button', { name: /Cerrar/ });
    if (await cerrar.count()) await cerrar.first().click().catch(() => {});
    await page.waitForTimeout(400);
    await page.getByText('Ingresos', { exact: true }).first().click();
    await page.waitForTimeout(700);
    const t = await texto(page);
    revisar('ingresos: quien entró hace 3 días', t.includes('Luis Gómez Ruiz') && t.includes('Centro OAX · AT Asesora Uno') && t.includes('951 444 5566'));
    revisar('ingresos: no quien entró hace 30 días', !t.includes('Rosa Díaz Cruz'));
    revisar('ingresos: sin desborde', (await ancho(page)) <= 391);
  }
  revisar('estructura con plantilla sin errores', !errores.length, errores.join(' | '));
  await ctx.close();
}

await browser.close();
servidor.close();
if (fallas.length) {
  console.log(`Pantallas: ${fallas.length} fallas\n- ${fallas.join('\n- ')}`);
  process.exit(1);
}
console.log('Pantallas: todo bien (oficina, tienda, acceso por persona, sin sesión, sin señal, celular chico, letra grande y modo oscuro)');
