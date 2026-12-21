/** Lee el texto de una foto. Todo ocurre en este servidor: la foto no se envía a terceros. */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createWorker } from 'tesseract.js';

const require = createRequire(import.meta.url);
const idioma = join(dirname(require.resolve('@tesseract.js-data/spa/package.json')), '4.0.0_best_int');

const ESPERA_MAXIMA_MS = 60_000;
let trabajador = null;
/** Una foto a la vez, para no llenar la memoria. */
let cola = Promise.resolve();

async function leer(imagen) {
  trabajador ??= createWorker('spa', 1, { langPath: idioma, gzip: true, cacheMethod: 'none' }).then(async (w) => {
    // Conserva los espacios entre columnas de una lista.
    await w.setParameters({ preserve_interword_spaces: '1' });
    return w;
  });
  let reloj;
  try {
    const w = await trabajador;
    const limite = new Promise((_, rechazar) => {
      reloj = setTimeout(() => rechazar(new Error('La foto tardó demasiado en leerse.')), ESPERA_MAXIMA_MS);
    });
    const { data } = await Promise.race([w.recognize(imagen, { rotateAuto: true }), limite]);
    return data.text;
  } catch (error) {
    // Si el lector falla, se crea de nuevo la próxima vez.
    const anterior = trabajador;
    trabajador = null;
    anterior?.then((w) => w.terminate()).catch(() => undefined);
    throw error;
  } finally {
    clearTimeout(reloj);
  }
}

export function leerImagen(imagen) {
  const resultado = cola.then(() => leer(imagen));
  cola = resultado.catch(() => undefined);
  return resultado;
}

export async function cerrarLector() {
  const w = await trabajador;
  trabajador = null;
  await w?.terminate();
}
