import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { crearApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { abrirBase } from '../src/db.js';

const config = cargarConfig({ CARPETA_DATOS: mkdtempSync(join(tmpdir(), 'mc-')) });
const db = await abrirBase();
const filas = (sql) => db.filas(sql);
const codigos = [];
let servidor;
let url;

before(async () => {
  const app = await crearApp({
    config,
    db,
    enviarCodigo: async (correo, codigo) => codigos.push({ correo, codigo }),
    leerImagen: async () => 'texto de prueba',
  });
  await new Promise((listo) => {
    servidor = app.listen(0, '127.0.0.1', listo);
  });
  url = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

async function pedir(ruta, cuerpo, { token, metodo = 'POST', cabeceras = {} } = {}) {
  const r = await fetch(url + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...cabeceras },
    body: cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });
  return { estado: r.status, cabeceras: r.headers, datos: await r.json().catch(() => null) };
}

const correo = 'prueba@ejemplo.test';
const clave = 'Prueba1234';
let sesion;

test('registro: guarda la contraseña cifrada, nunca en texto', async () => {
  const r = await pedir('/auth/registro', { nombre: '  Brandon  ', correo: '  PRUEBA@ejemplo.test ', clave });
  assert.equal(r.estado, 201);
  assert.equal(r.datos.usuario.correo, correo);
  assert.equal(r.datos.usuario.nombre, 'Brandon');
  assert.ok(r.datos.accessToken && r.datos.refreshToken);
  const [guardado] = await filas('SELECT * FROM usuarios');
  assert.match(guardado.clave, /^scrypt\$32768\$8\$1\$/);
  assert.ok(!JSON.stringify(guardado).includes(clave));
  const guardadas = (await filas('SELECT huella FROM sesiones')).map((s) => s.huella);
  assert.ok(!guardadas.includes(r.datos.refreshToken));
});

test('registro: rechaza claves débiles, correos malos y repetidos', async () => {
  assert.equal((await pedir('/auth/registro', { nombre: 'Ana', correo: 'a@b.co', clave: 'corta1' })).estado, 400);
  assert.equal((await pedir('/auth/registro', { nombre: 'Ana', correo: 'a@b.co', clave: 'sinnumeros' })).estado, 400);
  assert.equal((await pedir('/auth/registro', { nombre: 'Ana', correo: 'malo', clave })).estado, 400);
  assert.equal((await pedir('/auth/registro', { nombre: 'Ana', correo, clave })).estado, 409);
  assert.equal((await pedir('/auth/registro', '{no es json')).estado, 400);
  assert.equal((await pedir('/auth/registro', { correo: 'a@b.co', clave })).estado, 400);
  assert.equal((await pedir('/auth/registro', { nombre: '<script>', correo: 'a@b.co', clave })).estado, 400);
});

test('entrar: mismo mensaje para clave mala y correo que no existe', async () => {
  const mala = await pedir('/auth/entrar', { correo, clave: 'otraClave99' });
  const nadie = await pedir('/auth/entrar', { correo: 'nadie@ejemplo.test', clave });
  assert.equal(mala.estado, 401);
  assert.deepEqual(mala.datos, nadie.datos);
  const bien = await pedir('/auth/entrar', { correo, clave });
  assert.equal(bien.estado, 200);
  sesion = bien.datos;
});

test('el access token es un JWT firmado y se verifica', async () => {
  assert.equal(jwt.decode(sesion.accessToken).iss, 'mi-cartera');
  assert.equal((await pedir('/ocr', { imagen: '' }, { token: 'falso' })).estado, 401);
  const sinFirma = jwt.sign({ v: 0 }, '', { algorithm: 'none', subject: '1', issuer: 'mi-cartera' });
  assert.equal((await pedir('/ocr', { imagen: '' }, { token: sinFirma })).estado, 401);
  const otraFirma = jwt.sign({ v: 0 }, 'x'.repeat(40), { subject: '1', issuer: 'mi-cartera' });
  assert.equal((await pedir('/ocr', { imagen: '' }, { token: otraFirma })).estado, 401);
});

test('foto: solo con sesión y solo imágenes', async () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0x00]).toString('base64');
  assert.equal((await pedir('/ocr', { imagen: jpg })).estado, 401);
  const r = await pedir('/ocr', { imagen: jpg }, { token: sesion.accessToken });
  assert.equal(r.datos.texto, 'texto de prueba');
  assert.equal((await pedir('/ocr', { imagen: 'aG9sYQ==' }, { token: sesion.accessToken })).estado, 400);
});

test('el nombre viaja al entrar y se puede cambiar', async () => {
  assert.equal(sesion.usuario.nombre, 'Brandon');
  assert.equal((await pedir('/auth/nombre', { nombre: 'X' }, { token: sesion.accessToken })).estado, 400);
  const r = await pedir('/auth/nombre', { nombre: 'María  José' }, { token: sesion.accessToken });
  assert.equal(r.datos.usuario.nombre, 'María José');
  assert.equal((await pedir('/auth/nombre', { nombre: 'Ana' })).estado, 401);
});

test('refrescar: cada token sirve una sola vez', async () => {
  const primero = await pedir('/auth/refrescar', { refreshToken: sesion.refreshToken });
  assert.equal(primero.estado, 200);
  assert.equal((await pedir('/auth/refrescar', { refreshToken: sesion.refreshToken })).estado, 401);
  sesion = primero.datos;
});

test('recuperar: el código cambia la clave y cierra las sesiones anteriores', async () => {
  assert.deepEqual((await pedir('/auth/olvide', { correo: 'nadie@ejemplo.test' })).datos, { ok: true });
  assert.equal(codigos.length, 0);
  assert.deepEqual((await pedir('/auth/olvide', { correo })).datos, { ok: true });
  const { codigo } = codigos.at(-1);
  assert.match(codigo, /^\d{6}$/);
  assert.notEqual((await filas('SELECT huella FROM recuperaciones'))[0].huella, codigo);

  const malo = codigo === '000000' ? '000001' : '000000';
  assert.equal((await pedir('/auth/restablecer', { correo, codigo: malo, clave: 'NuevaClave1' })).estado, 400);
  const bien = await pedir('/auth/restablecer', { correo, codigo, clave: 'NuevaClave1' });
  assert.equal(bien.estado, 200);
  assert.equal((await pedir('/auth/restablecer', { correo, codigo, clave: 'OtraMas123' })).estado, 400);
  assert.equal((await pedir('/auth/refrescar', { refreshToken: sesion.refreshToken })).estado, 401);
  assert.equal((await pedir('/ocr', { imagen: '' }, { token: sesion.accessToken })).estado, 401);
  assert.equal((await pedir('/auth/entrar', { correo, clave })).estado, 401);
  sesion = bien.datos;
});

test('recuperar: el código se bloquea después de cinco errores', async () => {
  await pedir('/auth/olvide', { correo });
  const { codigo } = codigos.at(-1);
  const malo = codigo === '999999' ? '999998' : '999999';
  for (let i = 0; i < 5; i++) await pedir('/auth/restablecer', { correo, codigo: malo, clave: 'NuevaClave2' });
  assert.equal((await pedir('/auth/restablecer', { correo, codigo, clave: 'NuevaClave2' })).estado, 400);
});

test('cambiar clave, salir y eliminar la cuenta', async () => {
  const token = sesion.accessToken;
  assert.equal((await pedir('/auth/cambiar', { claveActual: 'mala', claveNueva: 'Tercera123' }, { token })).estado, 400);
  const cambio = await pedir('/auth/cambiar', { claveActual: 'NuevaClave1', claveNueva: 'Tercera123' }, { token });
  assert.equal(cambio.estado, 200);

  await pedir('/auth/salir', { refreshToken: cambio.datos.refreshToken });
  assert.equal((await pedir('/auth/refrescar', { refreshToken: cambio.datos.refreshToken })).estado, 401);

  const nuevo = cambio.datos.accessToken;
  assert.equal((await pedir('/auth/cuenta', { clave: 'mala' }, { token: nuevo, metodo: 'DELETE' })).estado, 400);
  assert.equal((await pedir('/auth/cuenta', { clave: 'Tercera123' }, { token: nuevo, metodo: 'DELETE' })).estado, 200);
  assert.equal(Number((await filas('SELECT COUNT(*) AS n FROM usuarios'))[0].n), 0);
  assert.equal(Number((await filas('SELECT COUNT(*) AS n FROM sesiones'))[0].n), 0);
});

test('frena los intentos repetidos de adivinar la clave', async () => {
  let ultimo;
  for (let i = 0; i < 10; i++) ultimo = await pedir('/auth/entrar', { correo: 'victima@ejemplo.test', clave: 'Intento123' });
  assert.equal(ultimo.estado, 429);
});

test('CORS: permite el navegador local y bloquea otros sitios', async () => {
  const local = await pedir('/salud', undefined, { metodo: 'GET', cabeceras: { Origin: 'http://localhost:8081' } });
  assert.equal(local.cabeceras.get('access-control-allow-origin'), 'http://localhost:8081');
  const ajeno = await pedir('/salud', undefined, { metodo: 'GET', cabeceras: { Origin: 'https://sitio-ajeno.com' } });
  assert.equal(ajeno.cabeceras.get('access-control-allow-origin'), null);
});

test('producción exige un secreto propio', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'mc-'));
  assert.throws(() => cargarConfig({ NODE_ENV: 'production', CARPETA_DATOS: carpeta }), /JWT_SECRET/);
  assert.throws(() => cargarConfig({ NODE_ENV: 'production', CARPETA_DATOS: carpeta, JWT_SECRET: 'x'.repeat(48) }), /DATABASE_URL/);
});
