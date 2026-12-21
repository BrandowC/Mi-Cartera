// Prueba el correo del servidor:  npm run probar-correo -- tucorreo@gmail.com
import { cargarConfig } from './config.js';
import { crearCorreo, verificarCorreo } from './correo.js';

const config = cargarConfig();
const destino = process.argv[2] || config.brevo?.remitente || config.smtp?.user;
if (!destino) {
  console.error('Escribe el correo de destino:  npm run probar-correo -- tucorreo@gmail.com');
  process.exit(1);
}
try {
  await verificarCorreo(config);
  console.log('✓ El servidor de correo aceptó tus datos.');
  await crearCorreo(config)(destino, '123456');
  console.log(`✓ Se envió un correo de prueba a ${destino} (código de ejemplo 123456). Revisa también spam.`);
} catch (error) {
  console.error('✗ No se pudo enviar el correo:', error.message);
  console.error('  Revisa BREVO_API_KEY y CORREO_REMITENTE (o los datos SMTP) en .env.');
  process.exit(1);
}
