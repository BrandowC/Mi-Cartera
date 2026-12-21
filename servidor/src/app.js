import express from 'express';
import {
  cifrarClave, crearAccessToken, crearLimite, huellaDe, huellaDeCodigo, iguales, leerAccessToken,
  nuevoCodigo, nuevoRefreshToken, verificarClave,
} from './seguridad.js';
import { avisar, cargarLlaves, crearEnvio, direccionPermitida, enviarPendientes } from './avisos.js';

const DIAS_SESION = 60;
const MINUTOS_CODIGO = 15;
const INTENTOS_CODIGO = 5;

class Fallo extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

const correoValido = (valor) => {
  const correo = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  if (correo.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) throw new Fallo(400, 'Escribe un correo válido.');
  return correo;
};

const claveNueva = (valor) => {
  if (typeof valor !== 'string' || valor.length < 8 || valor.length > 128 || !/\p{L}/u.test(valor) || !/\d/.test(valor)) {
    throw new Fallo(400, 'La contraseña debe tener mínimo 8 caracteres, con letras y números.');
  }
  return valor;
};

const nombreValido = (valor) => {
  const nombre = typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : '';
  if (nombre.length < 2 || nombre.length > 40 || !/^\p{L}[\p{L} '.-]*$/u.test(nombre)) {
    throw new Fallo(400, 'Escribe tu nombre (2 a 40 letras).');
  }
  return nombre;
};

const texto = (valor) => (typeof valor === 'string' && valor.length <= 512 ? valor : '');

export async function crearApp({ config, db, enviarCodigo, leerImagen, enviarAviso }) {
  const app = express();
  const llaves = await cargarLlaves(db);
  const mandar = enviarAviso ?? crearEnvio(llaves, config.contacto);
  app.locals.revisarAvisos = () => enviarPendientes(db, mandar);
  app.disable('x-powered-by');
  if (config.confiarProxy) app.set('trust proxy', 1);

  const limites = {
    entrarIp: crearLimite(40, 15),
    entrarCorreo: crearLimite(8, 15),
    registro: crearLimite(10, 60),
    olvideIp: crearLimite(15, 15),
    olvideCorreo: crearLimite(3, 15),
    restablecer: crearLimite(20, 15),
    foto: crearLimite(40, 60),
    avisos: crearLimite(120, 15),
  };
  const frenar = (permitido) => {
    if (!permitido) throw new Fallo(429, 'Demasiados intentos. Espera unos minutos.');
  };
  // Se compara contra esta clave cuando el correo no existe, para tardar lo mismo.
  const claveFalsa = await cifrarClave(nuevoRefreshToken());

  const una = async (sql, valores) => (await db.filas(sql, valores))[0];
  const porCorreo = (correo) => una('SELECT * FROM usuarios WHERE correo = $1', [correo]);
  const porId = (id) => una('SELECT * FROM usuarios WHERE id = $1', [id]);
  const cambiarClave = async (clave, id) => {
    await db.filas('UPDATE usuarios SET clave = $1, version = version + 1 WHERE id = $2', [clave, id]);
    await db.filas('DELETE FROM sesiones WHERE usuario_id = $1', [id]);
  };
  const cerrarSesion = (token) => db.filas('DELETE FROM sesiones WHERE huella = $1 RETURNING usuario_id, expira', [huellaDe(token)]);
  const despues = (ms) => new Date(Date.now() + ms);

  const abrirSesion = async (usuario) => {
    await db.filas('DELETE FROM sesiones WHERE expira < now()');
    const refreshToken = nuevoRefreshToken();
    await db.filas('INSERT INTO sesiones (huella, usuario_id, expira) VALUES ($1, $2, $3)', [
      huellaDe(refreshToken), usuario.id, despues(DIAS_SESION * 86_400_000),
    ]);
    return {
      usuario: { id: usuario.id, correo: usuario.correo, nombre: usuario.nombre },
      accessToken: crearAccessToken(usuario, config.secreto),
      refreshToken,
    };
  };

  /** Exige un access token vigente. Al cambiar la contraseña, los anteriores dejan de servir. */
  const conCuenta = async (req, _res, next) => {
    try {
      const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
      const datos = leerAccessToken(token ?? '', config.secreto);
      const usuario = await porId(Number(datos.sub));
      if (!usuario || usuario.version !== datos.v) throw new Error();
      req.usuario = usuario;
      next();
    } catch {
      next(new Fallo(401, 'Tu sesión venció. Vuelve a entrar.'));
    }
  };

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      ...(config.produccion && { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }),
    });
    const origen = req.headers.origin;
    const local = !config.produccion && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origen ?? '');
    if (origen && (local || config.origenes.includes(origen))) {
      res.set({
        'Access-Control-Allow-Origin': origen,
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE',
        Vary: 'Origin',
      });
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/salud', (_req, res) => res.json({ ok: true }));

  // La foto necesita un límite mayor y solo la puede enviar alguien con cuenta.
  app.post('/ocr', conCuenta, express.json({ limit: '12mb' }), async (req, res) => {
    frenar(limites.foto(req.usuario.id));
    const imagen = Buffer.from(typeof req.body?.imagen === 'string' ? req.body.imagen : '', 'base64');
    const esJpg = imagen[0] === 0xff && imagen[1] === 0xd8;
    const esPng = imagen.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    if (!esJpg && !esPng) throw new Fallo(400, 'Envía una foto en formato JPG o PNG.');
    res.json({ texto: await leerImagen(imagen) });
  });

  app.use(express.json({ limit: '20kb' }));

  app.post('/auth/registro', async (req, res) => {
    frenar(limites.registro(req.ip));
    const nombre = nombreValido(req.body?.nombre);
    const correo = correoValido(req.body?.correo);
    const clave = claveNueva(req.body?.clave);
    const cifrada = await cifrarClave(clave);
    const usuario = await una(
      'INSERT INTO usuarios (correo, clave, nombre) VALUES ($1, $2, $3) ON CONFLICT (correo) DO NOTHING RETURNING *',
      [correo, cifrada, nombre],
    );
    if (!usuario) throw new Fallo(409, 'Ya hay una cuenta con ese correo.');
    res.status(201).json(await abrirSesion(usuario));
  });

  app.post('/auth/entrar', async (req, res) => {
    frenar(limites.entrarIp(req.ip));
    const correo = correoValido(req.body?.correo);
    frenar(limites.entrarCorreo(correo));
    const usuario = await porCorreo(correo);
    const correcta = await verificarClave(texto(req.body?.clave), usuario?.clave ?? claveFalsa);
    if (!usuario || !correcta) throw new Fallo(401, 'Correo o contraseña incorrectos.');
    res.json(await abrirSesion(usuario));
  });

  /** Cada token de refresco sirve una sola vez. */
  app.post('/auth/refrescar', async (req, res) => {
    // Se borra y se lee en un solo paso: dos peticiones a la vez no pueden usar el mismo token.
    const [sesion] = await cerrarSesion(texto(req.body?.refreshToken));
    const usuario = sesion && sesion.expira > new Date() ? await porId(sesion.usuario_id) : null;
    if (!usuario) throw new Fallo(401, 'Tu sesión venció. Vuelve a entrar.');
    res.json(await abrirSesion(usuario));
  });

  app.post('/auth/salir', async (req, res) => {
    await cerrarSesion(texto(req.body?.refreshToken));
    res.json({ ok: true });
  });

  /** Responde igual exista o no el correo, para no revelar quién tiene cuenta. */
  app.post('/auth/olvide', async (req, res) => {
    frenar(limites.olvideIp(req.ip));
    const correo = correoValido(req.body?.correo);
    frenar(limites.olvideCorreo(correo));
    const usuario = await porCorreo(correo);
    if (usuario) {
      const codigo = nuevoCodigo();
      await db.filas(
        `INSERT INTO recuperaciones (usuario_id, huella, expira) VALUES ($1, $2, $3)
         ON CONFLICT (usuario_id) DO UPDATE SET huella = excluded.huella, expira = excluded.expira, intentos = 0`,
        [usuario.id, huellaDeCodigo(codigo, config.secreto), despues(MINUTOS_CODIGO * 60_000)],
      );
      enviarCodigo(correo, codigo).catch((e) => console.error('No se pudo enviar el correo:', e.message));
    }
    res.json({ ok: true });
  });

  app.post('/auth/restablecer', async (req, res) => {
    frenar(limites.restablecer(req.ip));
    const correo = correoValido(req.body?.correo);
    const clave = claveNueva(req.body?.clave);
    const invalido = new Fallo(400, 'El código no es correcto o ya venció. Pide uno nuevo.');
    const usuario = await porCorreo(correo);
    // El intento se cuenta antes de comparar, para que no se puedan probar muchos a la vez.
    const registro = usuario && (await una(
      'UPDATE recuperaciones SET intentos = intentos + 1 WHERE usuario_id = $1 AND intentos < $2 AND expira > now() RETURNING huella',
      [usuario.id, INTENTOS_CODIGO],
    ));
    if (!registro || !iguales(registro.huella, huellaDeCodigo(texto(req.body?.codigo), config.secreto))) throw invalido;
    // Se gasta el código antes de la parte lenta, para que no se use dos veces.
    const gastado = await una('DELETE FROM recuperaciones WHERE usuario_id = $1 AND huella = $2 RETURNING usuario_id', [usuario.id, registro.huella]);
    if (!gastado) throw invalido;
    await cambiarClave(await cifrarClave(clave), usuario.id);
    res.json(await abrirSesion(await porId(usuario.id)));
  });

  app.post('/auth/cambiar', conCuenta, async (req, res) => {
    frenar(limites.entrarCorreo(req.usuario.correo));
    if (!(await verificarClave(texto(req.body?.claveActual), req.usuario.clave))) {
      throw new Fallo(400, 'La contraseña actual no es correcta.');
    }
    const clave = claveNueva(req.body?.claveNueva);
    await cambiarClave(await cifrarClave(clave), req.usuario.id);
    res.json(await abrirSesion(await porId(req.usuario.id)));
  });

  app.post('/auth/nombre', conCuenta, async (req, res) => {
    const usuario = await una('UPDATE usuarios SET nombre = $1 WHERE id = $2 RETURNING *', [nombreValido(req.body?.nombre), req.usuario.id]);
    res.json({ usuario: { id: usuario.id, correo: usuario.correo, nombre: usuario.nombre } });
  });

  app.delete('/auth/cuenta', conCuenta, async (req, res) => {
    frenar(limites.entrarCorreo(req.usuario.correo));
    if (!(await verificarClave(texto(req.body?.clave), req.usuario.clave))) {
      throw new Fallo(400, 'La contraseña no es correcta.');
    }
    await db.filas('DELETE FROM usuarios WHERE id = $1', [req.usuario.id]);
    res.json({ ok: true });
  });

  app.get('/avisos/llave', (_req, res) => res.json({ llave: llaves.publicKey }));

  /** La llama un reloj externo para despertar el servidor. Solo envía lo que ya tocaba. */
  app.get('/avisos/revisar', async (_req, res) => {
    await app.locals.revisarAvisos();
    res.json({ ok: true });
  });

  /** Reemplaza los avisos programados de este celular. */
  app.post('/avisos', conCuenta, async (req, res) => {
    frenar(limites.avisos(req.usuario.id));
    const { endpoint, keys } = req.body?.suscripcion ?? {};
    const p256dh = texto(keys?.p256dh);
    const auth = texto(keys?.auth);
    if (!direccionPermitida(texto(endpoint)) || !p256dh || !auth) throw new Fallo(400, 'No se pudo registrar este celular para los avisos.');
    const lista = (Array.isArray(req.body.avisos) ? req.body.avisos.slice(0, 40) : [])
      .map((a) => ({ cuando: new Date(a?.cuando), titulo: texto(a?.titulo), cuerpo: texto(a?.cuerpo) }))
      .filter((a) => !Number.isNaN(a.cuando.getTime()) && a.cuando > new Date() && a.titulo);
    await db.filas(
      `INSERT INTO suscripciones (endpoint, usuario_id, p256dh, auth) VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE SET usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      [endpoint, req.usuario.id, p256dh, auth],
    );
    await db.filas('DELETE FROM avisos WHERE endpoint = $1', [endpoint]);
    for (const a of lista) {
      await db.filas('INSERT INTO avisos (endpoint, cuando, titulo, cuerpo) VALUES ($1, $2, $3, $4)', [endpoint, a.cuando, a.titulo, a.cuerpo]);
    }
    res.json({ ok: true, programados: lista.length });
  });

  app.post('/avisos/prueba', conCuenta, async (req, res) => {
    frenar(limites.avisos(req.usuario.id));
    const [fila] = await db.filas('SELECT * FROM suscripciones WHERE endpoint = $1 AND usuario_id = $2', [texto(req.body?.endpoint), req.usuario.id]);
    if (!fila || !(await avisar(db, mandar, fila, { titulo: 'Mi Cartera', cuerpo: 'Los avisos ya funcionan en este celular.' }))) {
      throw new Fallo(400, 'No pudimos enviar el aviso. Apaga y enciende los avisos.');
    }
    res.json({ ok: true });
  });

  /** Sin sesión, porque se usa al cerrarla: la dirección del celular es secreta y sirve de llave. */
  app.delete('/avisos', async (req, res) => {
    await db.filas('DELETE FROM suscripciones WHERE endpoint = $1', [typeof req.body?.endpoint === 'string' ? req.body.endpoint : '']);
    res.json({ ok: true });
  });

  app.use((_req, _res, next) => next(new Fallo(404, 'No encontrado.')));

  app.use((error, _req, res, _next) => {
    const estado = error.estado ?? (error.type === 'entity.too.large' ? 413 : error.status === 400 ? 400 : 500);
    if (estado === 500) console.error(error);
    const mensaje = error.estado
      ? error.message
      : estado === 413 ? 'El archivo es demasiado grande.' : estado === 400 ? 'No entendimos la solicitud.' : 'Algo salió mal en el servidor.';
    res.status(estado).json({ error: mensaje });
  });

  return app;
}
