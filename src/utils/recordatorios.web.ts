/**
 * Avisos en la PWA (Web Push). El navegador no puede programar avisos por sí solo:
 * la app le entrega al servidor los de los próximos 30 días y él los envía a su hora.
 */
import { pedir } from '@/auth/api';
import { pedirConSesion } from '@/hooks/useSesion';
import { planDeAvisos } from './avisos';
import type { ResumenFondo } from './fondos';
import type { Resumen } from './prestamos';

export const hayNotificaciones =
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function configurarNotificaciones(): void {}

export async function pedirPermiso(): Promise<boolean> {
  if (!hayNotificaciones) return false;
  // Debe pedirse justo al tocar el interruptor: iPhone lo exige.
  return (await Notification.requestPermission()) === 'granted';
}

const aBytes = (base64: string) => {
  const limpio = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(limpio), (c) => c.charCodeAt(0));
};

async function reprogramar(resumenes: Resumen[], hoy: string, activo: boolean, hora: number, fondos: ResumenFondo[]): Promise<void> {
  const registro = await navigator.serviceWorker.getRegistration();
  if (!registro) return;
  let suscripcion = await registro.pushManager.getSubscription();

  if (!activo || Notification.permission !== 'granted') {
    if (suscripcion) {
      await pedir('/avisos', { endpoint: suscripcion.endpoint }, { metodo: 'DELETE' }).catch(() => undefined);
      await suscripcion.unsubscribe();
    }
    return;
  }

  if (!suscripcion) {
    const { llave } = await pedir<{ llave: string }>('/avisos/llave', undefined, { metodo: 'GET' });
    suscripcion = await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(llave) });
  }
  const avisos = planDeAvisos(resumenes, hoy, new Date(), hora, fondos).map((a) => ({ cuando: a.cuando.toISOString(), titulo: a.titulo, cuerpo: a.cuerpo }));
  await pedirConSesion('/avisos', { suscripcion: suscripcion.toJSON(), avisos });
}

let cola: Promise<void> = Promise.resolve();

export function programarRecordatorios(resumenes: Resumen[], hoy: string, activo: boolean, hora: number, fondos: ResumenFondo[] = []): Promise<void> {
  if (!hayNotificaciones) return Promise.resolve();
  cola = cola
    .then(() => reprogramar(resumenes, hoy, activo, hora, fondos))
    .catch((e) => console.warn('No se pudieron programar los recordatorios', e));
  return cola;
}

/** Envía un aviso de prueba a este celular. */
export async function probarAviso(): Promise<void> {
  const registro = await navigator.serviceWorker.getRegistration();
  const suscripcion = await registro?.pushManager.getSubscription();
  if (!suscripcion) throw new Error('Este celular todavía no está registrado. Apaga y enciende los avisos.');
  await pedirConSesion('/avisos/prueba', { endpoint: suscripcion.endpoint });
}

export const permisoDado = () => hayNotificaciones && Notification.permission === 'granted';
