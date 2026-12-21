/** Cifrado de contraseñas, tokens y límites de intentos. */
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import jwt from 'jsonwebtoken';

const derivar = promisify(scrypt);
// scrypt es lento y usa memoria a propósito: si roban la base, adivinar claves sale muy caro.
const PARAMETROS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const LARGO = 64;

export async function cifrarClave(clave) {
  const sal = randomBytes(16);
  const huella = await derivar(clave.normalize('NFKC'), sal, LARGO, PARAMETROS);
  return ['scrypt', PARAMETROS.N, PARAMETROS.r, PARAMETROS.p, sal.toString('base64'), huella.toString('base64')].join('$');
}

export async function verificarClave(clave, guardada) {
  const [tipo, N, r, p, sal, huella] = guardada.split('$');
  if (tipo !== 'scrypt') return false;
  const esperada = Buffer.from(huella, 'base64');
  const calculada = await derivar(clave.normalize('NFKC'), Buffer.from(sal, 'base64'), esperada.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: PARAMETROS.maxmem,
  });
  return timingSafeEqual(calculada, esperada);
}

const EMISOR = 'mi-cartera';

export const crearAccessToken = (usuario, secreto) =>
  jwt.sign({ v: usuario.version }, secreto, { algorithm: 'HS256', expiresIn: '15m', issuer: EMISOR, subject: String(usuario.id) });

export const leerAccessToken = (token, secreto) => jwt.verify(token, secreto, { algorithms: ['HS256'], issuer: EMISOR });

export const nuevoRefreshToken = () => randomBytes(48).toString('base64url');
export const huellaDe = (texto) => createHash('sha256').update(texto).digest('hex');

export const nuevoCodigo = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
/** El código es corto, por eso se cifra junto con el secreto del servidor. */
export const huellaDeCodigo = (codigo, secreto) => createHmac('sha256', secreto).update(codigo).digest('hex');
export const iguales = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Límite de intentos en memoria: `maximo` veces por ventana de tiempo. */
export function crearLimite(maximo, minutos) {
  const intentos = new Map();
  const ventana = minutos * 60_000;
  return (clave) => {
    const ahora = Date.now();
    if (intentos.size > 10_000) {
      for (const [k, v] of intentos) if (ahora - v[v.length - 1] > ventana) intentos.delete(k);
    }
    const recientes = (intentos.get(clave) ?? []).filter((t) => ahora - t < ventana);
    if (recientes.length >= maximo) return false;
    recientes.push(ahora);
    intentos.set(clave, recientes);
    return true;
  };
}
