/**
 * Cada cuenta que entra en el mismo celular tiene sus propios datos y su PIN.
 * La primera usa los archivos de siempre, para conservar lo que ya estaba guardado.
 */
import * as Crypto from 'expo-crypto';
import { almacen } from './almacen';

const DUENO = 'micartera.dueno';

export async function sufijoDeCuenta(correo: string): Promise<string> {
  const huella = (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, correo)).slice(0, 16);
  const dueno = await almacen.leer(DUENO);
  if (!dueno) await almacen.escribir(DUENO, huella);
  return !dueno || dueno === huella ? '' : `-${huella}`;
}
