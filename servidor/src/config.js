import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function cargarConfig(env = process.env) {
  const produccion = env.NODE_ENV === 'production';
  const carpeta = env.CARPETA_DATOS || fileURLToPath(new URL('../datos', import.meta.url));
  mkdirSync(carpeta, { recursive: true });

  let secreto = env.JWT_SECRET;
  if (!secreto) {
    if (produccion) throw new Error('Falta JWT_SECRET en el archivo .env');
    // En desarrollo se crea uno y se guarda para no cerrar las sesiones al reiniciar.
    const ruta = join(carpeta, 'jwt.secreto');
    if (!existsSync(ruta)) writeFileSync(ruta, randomBytes(48).toString('base64url'), { mode: 0o600 });
    secreto = readFileSync(ruta, 'utf8').trim();
  }
  if (secreto.length < 32) throw new Error('JWT_SECRET debe tener al menos 32 caracteres.');

  if (produccion && !env.DATABASE_URL) throw new Error('Falta DATABASE_URL (la dirección de la base en Neon).');

  return {
    // Quien responde por los avisos (lo pide el estándar Web Push).
    contacto: env.RENDER_EXTERNAL_URL || 'https://github.com/BrandowC/Mi-Cartera',
    produccion,
    puerto: Number(env.PORT) || 4000,
    base: { url: env.DATABASE_URL || '', carpeta: join(carpeta, 'postgres') },
    secreto,
    origenes: (env.ORIGENES || '').split(',').map((o) => o.trim()).filter(Boolean),
    confiarProxy: env.TRUST_PROXY === '1',
    // En Render gratis los puertos de correo (SMTP) están cerrados: se envía con Gmail por HTTPS.
    gmail: env.GMAIL_SCRIPT_URL ? { url: env.GMAIL_SCRIPT_URL.trim(), clave: env.GMAIL_SCRIPT_CLAVE || '' } : null,
    smtp: env.SMTP_HOST
      ? {
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT) || 465,
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
          from: env.SMTP_FROM || env.SMTP_USER,
          // Solo para probar con un servidor de correo local, nunca en producción.
          sinTls: env.SMTP_SIN_TLS === '1' && env.NODE_ENV !== 'production',
        }
      : null,
  };
}
