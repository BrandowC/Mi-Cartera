import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { crearApp } from '../src/app.js';
import { direccionPermitida } from '../src/avisos.js';
import { cargarConfig } from '../src/config.js';
import { abrirBase } from '../src/db.js';

const config = cargarConfig({ CARPETA_DATOS: mkdtempSync(join(tmpdir(), 'mc-')) });
const enviados = [];
let db, app, servidor, url, token;
const endpoint = 'https://web.push.apple.com/' + 'x'.repeat(150);
const suscripcion = { endpoint, keys: { p256dh: 'llave', auth: 'auth' } };

const pedir = (ruta, cuerpo, metodo = 'POST', conToken = true) =>
  fetch(url + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(conToken && { Authorization: `Bearer ${token}` }) },
    body: cuerpo && JSON.stringify(cuerpo),
  }).then(async (r) => ({ estado: r.status, datos: await r.json() }));

before(async () => {
  db = await abrirBase();
  app = await crearApp({ config, db, enviarCodigo: async () => {}, leerImagen: async () => '', enviarAviso: async (s, m) => enviados.push({ s, m }) });
  await new Promise((listo) => { servidor = app.listen(0, '127.0.0.1', listo); });
  url = `http://127.0.0.1:${servidor.address().port}`;
  token = (await pedir('/auth/registro', { nombre: 'Ana', correo: 'avisos@ejemplo.test', clave: 'Prueba1234' })).datos.accessToken;
});
after(() => servidor.close());

test('solo se aceptan los servicios de avisos de los navegadores', () => {
  assert.ok(direccionPermitida('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(direccionPermitida(endpoint));
  for (const mala of ['http://web.push.apple.com/a', 'https://localhost/a', 'https://push.apple.com.malo.com/a', 'https://169.254.169.254/']) {
    assert.equal(direccionPermitida(mala), false, mala);
  }
});

test('programa los avisos y envía cada uno una sola vez cuando llega su hora', async () => {
  assert.match((await pedir('/avisos/llave', undefined, 'GET', false)).datos.llave, /^[\w-]{80,}$/);
  const manana = new Date(Date.now() + 86_400_000).toISOString();
  const r = await pedir('/avisos', { suscripcion, avisos: [{ cuando: manana, titulo: 'Cobros de hoy', cuerpo: 'Tienes 1 cobro.' }] });
  assert.equal(r.datos.programados, 1);

  await pedir('/avisos/revisar', undefined, 'GET', false);
  assert.equal(enviados.length, 0);
  await db.filas("UPDATE avisos SET cuando = now() - interval '1 minute'");
  await pedir('/avisos/revisar', undefined, 'GET', false);
  await pedir('/avisos/revisar', undefined, 'GET', false);
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].m.cuerpo, 'Tienes 1 cobro.');
});

test('el aviso de prueba sale y al quitar el celular se borra todo', async () => {
  assert.equal((await pedir('/avisos/prueba', { endpoint })).estado, 200);
  assert.equal(enviados.length, 2);
  await pedir('/avisos', { endpoint }, 'DELETE', false);
  assert.equal((await db.filas('SELECT * FROM suscripciones')).length, 0);
});
