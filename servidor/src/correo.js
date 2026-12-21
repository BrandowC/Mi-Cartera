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

/** Envío por HTTPS con Brevo (sirve en hostings que bloquean SMTP). */
async function enviarPorBrevo({ clave, remitente }, mensaje) {
  const respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': clave, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Mi Cartera', email: remitente },
      to: [{ email: mensaje.to }],
      subject: mensaje.subject,
      textContent: mensaje.text,
      htmlContent: mensaje.html,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!respuesta.ok) throw new Error(`Brevo respondió ${respuesta.status}: ${(await respuesta.text()).slice(0, 200)}`);
}

export function crearCorreo({ smtp, brevo, produccion }) {
  const transporte = !brevo && smtp ? crearTransporte(smtp) : null;

  return async function enviarCodigo(correo, codigo) {
    if (!transporte && !brevo) {
      if (produccion) console.error('No se envió el código: falta BREVO_API_KEY (o SMTP) en la configuración');
      else console.log(`
[SOLO DESARROLLO] Código de recuperación para ${correo}: ${codigo}
`);
      return;
    }
    const mensaje = {
      to: correo,
      subject: 'Tu código para cambiar la contraseña de Mi Cartera',
      text: `Tu código es ${codigo}. Vence en 15 minutos.
Si no lo pediste, ignora este correo.`,
      html: `<div style="font-family:Arial,sans-serif;background:#0B232D;color:#fff;border-radius:16px;padding:28px;max-width:420px">
        <h2 style="margin:0 0 12px">Mi Cartera</h2><p>Usa este código para cambiar tu contraseña:</p>
        <p style="font-size:34px;letter-spacing:8px;color:#FFB08A;font-weight:bold">${codigo}</p>
        <p style="color:#9CC0CA">Vence en 15 minutos. Si no lo pediste, ignora este correo.</p></div>`,
    };
    if (brevo) await enviarPorBrevo(brevo, mensaje);
    else await transporte.sendMail({ from: smtp.from, ...mensaje });
  };
}

/** Revisa que los datos del correo sirvan, sin enviar nada. */
export async function verificarCorreo({ smtp, brevo }) {
  if (brevo) {
    if (!brevo.remitente) throw new Error('Falta CORREO_REMITENTE (el correo verificado en Brevo).');
    const r = await fetch('https://api.brevo.com/v3/account', { headers: { 'api-key': brevo.clave } });
    if (!r.ok) throw new Error(`Brevo rechazó la clave (${r.status}).`);
    return;
  }
  if (!smtp) throw new Error('Falta BREVO_API_KEY o SMTP_HOST en el archivo .env');
  await crearTransporte(smtp).verify();
}
