/** Comunicación con el servidor de cuentas. */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Dirección del servidor. En la app publicada se define EXPO_PUBLIC_API_URL;
 * en desarrollo se usa el mismo computador que sirve la app, en el puerto 4000.
 */
export function direccionServidor(): string {
  const configurada = process.env.EXPO_PUBLIC_API_URL;
  if (configurada) return configurada.replace(/\/+$/, '');
  if (!__DEV__) return '';
  const equipo = Platform.OS === 'web'
    ? globalThis.location?.hostname
    : Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${equipo || 'localhost'}:4000`;
}

export class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string) {
    super(mensaje);
  }
}

export async function pedir<T>(ruta: string, cuerpo?: object, opciones: { token?: string; metodo?: string; espera?: number } = {}): Promise<T> {
  const base = direccionServidor();
  if (!base) throw new ErrorApi(0, 'Esta versión no tiene configurada la dirección del servidor.');
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), opciones.espera ?? 15_000);
  let respuesta: Response;
  try {
    respuesta = await fetch(base + ruta, {
      method: opciones.metodo ?? 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(opciones.token ? { Authorization: `Bearer ${opciones.token}` } : {}),
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: control.signal,
    });
  } catch {
    throw new ErrorApi(0, 'No pudimos conectar con el servidor. Revisa tu internet e inténtalo otra vez.');
  } finally {
    clearTimeout(reloj);
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new ErrorApi(respuesta.status, datos?.error ?? 'Algo salió mal en el servidor.');
  return datos as T;
}
