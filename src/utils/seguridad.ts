/** PIN (guardado cifrado) y huella / Face ID. */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { almacen } from '@/auth/almacen';
import { comprobarLlaveWeb, crearLlaveWeb, hayLectorWeb, nombreLectorWeb } from './huellaWeb';

const esWeb = Platform.OS === 'web';
let clave = 'micartera.pin';
let claveHuella = 'micartera.huella';

/** Cada cuenta tiene su propio PIN. */
export function usarPinDeCuenta(sufijo: string): void {
  clave = `micartera.pin${sufijo}`;
  claveHuella = `micartera.huella${sufijo}`;
}

const guardado = {
  leer: () => almacen.leer(clave),
  escribir: (valor: string) => almacen.escribir(clave, valor),
  borrar: () => almacen.borrar(clave),
};

const cifrar = (pin: string, sal: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${sal}:${pin}`);

export async function guardarPin(pin: string): Promise<void> {
  const sal = Crypto.randomUUID();
  await guardado.escribir(`${sal}:${await cifrar(pin, sal)}`);
}

export async function hayPin(): Promise<boolean> {
  return Boolean(await guardado.leer());
}

export async function verificarPin(pin: string): Promise<boolean> {
  const valor = await guardado.leer();
  if (!valor) return false;
  const [sal, huella] = valor.split(':');
  return (await cifrar(pin, sal)) === huella;
}

export async function borrarPin(): Promise<void> {
  await guardado.borrar();
}

export interface EstadoBiometria {
  disponible: boolean;
  /** "Face ID", "Reconocimiento facial" o "Huella", según el celular. */
  nombre: string;
  /** Si no está disponible, la razón en palabras sencillas. */
  motivo: string;
}

/**
 * Prepara la huella y Face ID. En iPhone se necesita la app instalada: Expo Go
 * no puede usar Face ID. El permiso de Face ID ya está declarado en app.json.
 */
export async function estadoBiometria(): Promise<EstadoBiometria> {
  const tipos = esWeb ? [] : await LocalAuthentication.supportedAuthenticationTypesAsync();
  const facial = tipos.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
  const nombre = facial ? (Platform.OS === 'ios' ? 'Face ID' : 'Reconocimiento facial') : 'Huella';

  if (esWeb) {
    const disponible = await hayLectorWeb();
    return { disponible, nombre: nombreLectorWeb(), motivo: disponible ? '' : 'Este equipo o navegador no tiene Face ID ni huella disponibles.' };
  }
  if (Platform.OS === 'ios' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return { disponible: false, nombre: 'Face ID', motivo: 'Face ID no funciona en Expo Go. Estará en la app instalada.' };
  }
  if (!(await LocalAuthentication.hasHardwareAsync())) {
    return { disponible: false, nombre, motivo: 'Este celular no tiene lector de huella ni de rostro.' };
  }
  if (!(await LocalAuthentication.isEnrolledAsync())) {
    return { disponible: false, nombre, motivo: 'Primero registra tu huella o rostro en los ajustes del celular.' };
  }
  return { disponible: true, nombre, motivo: '' };
}

export async function biometriaDisponible(): Promise<boolean> {
  return (await estadoBiometria()).disponible;
}

export async function pedirBiometria(): Promise<boolean> {
  if (esWeb) {
    // Sin consultas previas: el iPhone exige que se pida apenas se toca el botón.
    const id = await almacen.leer(claveHuella);
    return id ? comprobarLlaveWeb(id).catch(() => false) : false;
  }
  if (!(await biometriaDisponible())) return false;
  const resultado = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Desbloquear Mi Cartera',
    cancelLabel: 'Usar PIN',
    disableDeviceFallback: true,
  });
  return resultado.success;
}

/** Al encender el interruptor: en la web crea la llave; en el celular solo confirma. */
export async function activarBiometria(): Promise<boolean> {
  if (!esWeb) return pedirBiometria();
  const id = await crearLlaveWeb().catch(() => null);
  if (id) await almacen.escribir(claveHuella, id);
  return Boolean(id);
}
