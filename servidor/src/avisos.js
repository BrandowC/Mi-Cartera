/**
 * Avisos de cobro para la PWA (Web Push). Se guarda solo el texto ya armado
 * ("Tienes 2 cobros por $...") y la hora; no los clientes ni los préstamos.
 */
import * as webpush from 'web-push';

/** Solo se acepta enviar a los servicios de avisos de los navegadores. */
const SERVICIOS = ['fcm.googleapis.com', '.push.apple.com', '.push.services.mozilla.com', '.notify.windows.com'];

export function direccionPermitida(direccion) {
  try {
    const u = new URL(direccion);
    return u.protocol === 'https:' && !u.port && SERVICIOS.some((s) => (s.startsWith('.') ? u.hostname.endsWith(s) : u.hostname === s));
  } catch {
    return false;
  }
}

/** Las llaves se crean una vez y quedan en la base: no hay que configurarlas. */
export async function cargarLlaves(db) {
  const nuevas = webpush.generateVAPIDKeys();
  await db.filas('INSERT INTO ajustes_servidor (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO NOTHING', ['vapid', JSON.stringify(nuevas)]);
  const [fila] = await db.filas('SELECT valor FROM ajustes_servidor WHERE clave = $1', ['vapid']);
  return JSON.parse(fila.valor);
}

export function crearEnvio(llaves, contacto) {
  return (suscripcion, mensaje) =>
    webpush.sendNotification(suscripcion, JSON.stringify(mensaje), {
      vapidDetails: { subject: contacto, publicKey: llaves.publicKey, privateKey: llaves.privateKey },
      TTL: 12 * 3600,
      urgency: 'high',
      timeout: 15_000,
    });
}

/** Envía un aviso; si el celular ya no existe, lo borra. Devuelve si salió. */
export async function avisar(db, enviarAviso, fila, mensaje) {
  try {
    await enviarAviso({ endpoint: fila.endpoint, keys: { p256dh: fila.p256dh, auth: fila.auth } }, mensaje);
    return true;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) await db.filas('DELETE FROM suscripciones WHERE endpoint = $1', [fila.endpoint]);
    else console.error('No se pudo enviar un aviso:', e.statusCode ?? e.message);
    return false;
  }
}

/** Manda los avisos cuya hora ya llegó. Se puede llamar cuantas veces se quiera. */
export async function enviarPendientes(db, enviarAviso) {
  // Se borran al leerlos, para que dos revisiones a la vez no los envíen dos veces.
  const vencidos = await db.filas(
    `DELETE FROM avisos a USING suscripciones s
     WHERE a.endpoint = s.endpoint AND a.cuando <= now()
     RETURNING a.titulo, a.cuerpo, a.cuando, s.endpoint, s.p256dh, s.auth`,
  );
  let enviados = 0;
  for (const fila of vencidos) {
    // Un aviso de hace más de 12 horas ya no sirve.
    if (Date.now() - new Date(fila.cuando).getTime() > 12 * 3600_000) continue;
    if (await avisar(db, enviarAviso, fila, { titulo: fila.titulo, cuerpo: fila.cuerpo })) enviados++;
  }
  return enviados;
}
