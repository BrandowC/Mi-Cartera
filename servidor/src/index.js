import { networkInterfaces } from 'node:os';
import { crearApp } from './app.js';
import { cargarConfig } from './config.js';
import { crearCorreo } from './correo.js';
import { abrirBase } from './db.js';
import { leerImagen } from './ocr.js';

const config = cargarConfig();
const app = await crearApp({ config, db: await abrirBase(config.base), enviarCodigo: crearCorreo(config), leerImagen });

// Mientras el servidor esté despierto, revisa los avisos cada minuto.
setInterval(() => app.locals.revisarAvisos().catch((e) => console.error('Avisos:', e.message)), 60_000);

app.listen(config.puerto, '0.0.0.0', (error) => {
  if (error) throw error;
  console.log(`Servidor de Mi Cartera listo en el puerto ${config.puerto}`);
  console.log(`  En este computador: http://localhost:${config.puerto}`);
  for (const red of Object.values(networkInterfaces()).flat()) {
    if (red && red.family === 'IPv4' && !red.internal) console.log(`  En tu red Wi-Fi:    http://${red.address}:${config.puerto}`);
  }
  if (!config.smtp && !config.gmail) console.log('  Correo sin configurar: los códigos de recuperación aparecerán aquí (solo en desarrollo).');
});
