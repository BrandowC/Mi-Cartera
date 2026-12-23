/** Notificaciones locales de los cobros de cada día (no necesitan internet). */
import { Platform } from 'react-native';
import { planDeAvisos } from './avisos';
import type { ResumenFondo } from './fondos';
import type { Resumen } from './prestamos';

const CANAL = 'cobros';

/** Se carga solo cuando se usa: en web no existe y en Expo Go tiene límites. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const modulo = () => require('expo-notifications') as typeof import('expo-notifications');

export const hayNotificaciones = Platform.OS !== 'web';

export function configurarNotificaciones(): void {
  if (!hayNotificaciones) return;
  try {
    modulo().setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
  } catch (e) {
    console.warn('Notificaciones no disponibles', e);
  }
}

export async function pedirPermiso(): Promise<boolean> {
  if (!hayNotificaciones) return false;
  try {
    const N = modulo();
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CANAL, { name: 'Cobros del día', importance: N.AndroidImportance.HIGH });
    }
    let permiso = await N.getPermissionsAsync();
    if (!permiso.granted) permiso = await N.requestPermissionsAsync();
    return permiso.granted;
  } catch (e) {
    console.warn('No se pudo pedir el permiso', e);
    return false;
  }
}

async function reprogramar(resumenes: Resumen[], hoy: string, activo: boolean, hora: number, fondos: ResumenFondo[]): Promise<void> {
  const N = modulo();
  // Siempre se borra lo anterior: así un cobro ya pagado no avisa.
  await N.cancelAllScheduledNotificationsAsync();
  if (!activo) return;

  for (const aviso of planDeAvisos(resumenes, hoy, new Date(), hora, fondos)) {
    await N.scheduleNotificationAsync({
      content: { title: aviso.titulo, body: aviso.cuerpo },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: aviso.cuando, channelId: CANAL },
    });
  }
}

/** Solo la versión web usa estas dos; en el celular los avisos son locales. */
export async function probarAviso(): Promise<void> {}
export const permisoDado = () => true;

let cola: Promise<void> = Promise.resolve();

export function programarRecordatorios(resumenes: Resumen[], hoy: string, activo: boolean, hora: number, fondos: ResumenFondo[] = []): Promise<void> {
  if (!hayNotificaciones) return Promise.resolve();
  cola = cola
    .then(() => reprogramar(resumenes, hoy, activo, hora, fondos))
    .catch((e) => console.warn('No se pudieron programar los recordatorios', e));
  return cola;
}
