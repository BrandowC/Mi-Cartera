import nodemailer from 'nodemailer';

function crearTransporte(smtp) {
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: smtp.port !== 465 && !smtp.sinTls,
    ignoreTLS: Boolean(smtp.sinTls),
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
}

/** Envío por HTTPS a un Apps Script propio que manda el correo desde Gmail. */
async function enviarPorGmail({ url, clave }, correo, codigo) {
  const respuesta = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clave, correo, codigo }),
    signal: AbortSignal.timeout(30_000),
  });
  // Apps Script responde 200 aunque falle: hay que mirar el contenido.
  const datos = await respuesta.json().catch(() => null);
  if (!datos?.ok) throw new Error(`Gmail (Apps Script) no envió: ${datos?.error ?? `respuesta ${respuesta.status}; revisa que el acceso sea "Cualquier persona"`}`);
}

export function crearCorreo({ smtp, gmail, produccion }) {
  const transporte = !gmail && smtp ? crearTransporte(smtp) : null;

  return async function enviarCodigo(correo, codigo) {
    if (gmail) return enviarPorGmail(gmail, correo, codigo);
    if (!transporte) {
      if (produccion) console.error('No se envió el código: falta GMAIL_SCRIPT_URL (o SMTP) en la configuración');
      else console.log(`
[SOLO DESARROLLO] Código de recuperación para ${correo}: ${codigo}
`);
      return;
    }
    await transporte.sendMail({
      from: smtp.from,
      to: correo,
      subject: 'Tu código para cambiar la contraseña de Mi Cartera',
      text: `Tu código es ${codigo}. Vence en 15 minutos.
Si no lo pediste, ignora este correo.`,
      html: `<div style="font-family:Arial,sans-serif;background:#0B232D;color:#fff;border-radius:16px;padding:28px;max-width:420px">
        <h2 style="margin:0 0 12px">Mi Cartera</h2><p>Usa este código para cambiar tu contraseña:</p>
        <p style="font-size:34px;letter-spacing:8px;color:#FFB08A;font-weight:bold">${codigo}</p>
        <p style="color:#9CC0CA">Vence en 15 minutos. Si no lo pediste, ignora este correo.</p></div>`,
    });
  };
}

/** Revisa que los datos del correo sirvan, sin enviar nada. */
export async function verificarCorreo({ smtp }) {
  if (!smtp) throw new Error('Falta SMTP_HOST en el archivo .env');
  await crearTransporte(smtp).verify();
}
