import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { SMTPServer } from 'smtp-server';
import { crearApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { crearCorreo, verificarCorreo } from '../src/correo.js';
import { abrirBase } from '../src/db.js';

/** Servidor de correo falso: guarda lo que le envían, para comprobar que el correo sale. */
const recibidos = [];
let smtpServidor;
let servidor;
let url;
const config = cargarConfig({ CARPETA_DATOS: mkdtempSync(join(tmpdir(), 'mc-')) });

before(async () => {
  smtpServidor = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'],
    onData(stream, sesion, listo) {
      const partes = [];
      stream.on('data', (p) => partes.push(p));
      stream.on('end', () => {
        recibidos.push({ para: sesion.envelope.rcptTo.map((r) => r.address), texto: Buffer.concat(partes).toString('utf8') });
        listo();
      });
    },
  });
  await new Promise((listo) => smtpServidor.listen(0, '127.0.0.1', listo));

  const smtp = { host: '127.0.0.1', port: smtpServidor.server.address().port, from: 'Mi Cartera <no-responder@ejemplo.test>', sinTls: true };
  config.smtp = smtp;
  const app = await crearApp({ config, db: await abrirBase(), enviarCodigo: crearCorreo({ smtp, produccion: false }), leerImagen: async () => '' });
  await new Promise((listo) => {
    servidor = app.listen(0, '127.0.0.1', listo);
  });
  url = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => {
  servidor.close();
  smtpServidor.close();
});

const pedir = (ruta, cuerpo) =>
  fetch(url + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }).then(async (r) => ({ estado: r.status, datos: await r.json() }));

test('el servidor de correo acepta la configuración', async () => {
  await verificarCorreo(config);
  await assert.rejects(verificarCorreo({ smtp: { ...config.smtp, port: 1 } }));
});

test('olvidé mi contraseña: llega un correo con el código y el código sirve', async () => {
  const correo = 'cliente@ejemplo.test';
  assert.equal((await pedir('/auth/registro', { nombre: 'Brandon', correo, clave: 'Prueba1234' })).estado, 201);

  assert.equal((await pedir('/auth/olvide', { correo })).estado, 200);
  for (let i = 0; i < 200 && !recibidos.length; i++) await new Promise((r) => setTimeout(r, 50));

  assert.equal(recibidos.length, 1);
  assert.deepEqual(recibidos[0].para, [correo]);
  assert.match(recibidos[0].texto, /Subject: .*contrase/is);
  // Se busca la frase del mensaje: las cabeceras del correo también traen números largos.
  const codigo = /es (\d{6})\./.exec(recibidos[0].texto.replace(/=\r?\n/g, ''))?.[1];
  assert.ok(codigo, 'el correo trae un código de 6 números');

  const r = await pedir('/auth/restablecer', { correo, codigo, clave: 'ClaveNueva99' });
  assert.equal(r.estado, 200);
  assert.equal((await pedir('/auth/entrar', { correo, clave: 'ClaveNueva99' })).estado, 200);
});

test('un correo que no tiene cuenta no recibe nada', async () => {
  const antes = recibidos.length;
  assert.equal((await pedir('/auth/olvide', { correo: 'nadie@ejemplo.test' })).estado, 200);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(recibidos.length, antes);
});

test('con Brevo el correo sale por HTTPS con la clave en la cabecera', async (t) => {
  const llamadas = [];
  t.mock.method(globalThis, 'fetch', async (direccion, opciones) => {
    llamadas.push({ direccion, opciones });
    return new Response('{}', { status: 201 });
  });
  const brevo = { clave: 'clave-de-prueba', remitente: 'app@ejemplo.test' };
  await crearCorreo({ brevo, produccion: true })('cliente@ejemplo.test', '123456');
  const [{ direccion, opciones }] = llamadas;
  assert.equal(direccion, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(opciones.headers['api-key'], 'clave-de-prueba');
  const cuerpo = JSON.parse(opciones.body);
  assert.equal(cuerpo.sender.email, 'app@ejemplo.test');
  assert.deepEqual(cuerpo.to, [{ email: 'cliente@ejemplo.test' }]);
  assert.match(cuerpo.textContent, /123456/);
});
