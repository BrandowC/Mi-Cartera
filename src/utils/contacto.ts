import { Linking, Platform } from 'react-native';
import { avisar } from './dialogos';
import { soloDigitos } from './formato';

/** En el celular, la PWA abre directo la aplicación; abrir una página deja una pantalla en blanco. */
const celularWeb = () => Platform.OS === 'web' && /iPhone|iPad|iPod|Android/i.test(globalThis.navigator?.userAgent ?? '');

async function abrir(url: string, fallo: string) {
  if (celularWeb()) {
    window.location.href = url;
    return;
  }
  try {
    await Linking.openURL(url);
  } catch {
    avisar('No se pudo abrir', fallo);
  }
}

export function llamar(numero: string) {
  return abrir(`tel:${soloDigitos(numero)}`, 'Este celular no permite hacer llamadas.');
}

export function whatsapp(numero: string, mensaje = '') {
  const d = soloDigitos(numero);
  const completo = d.length === 10 ? `57${d}` : d;
  if (celularWeb()) return abrir(`whatsapp://send?phone=${completo}&text=${encodeURIComponent(mensaje)}`, '');
  const texto = mensaje ? `?text=${encodeURIComponent(mensaje)}` : '';
  return abrir(`https://wa.me/${completo}${texto}`, 'Revisa que tengas WhatsApp instalado.');
}

/** Abre WhatsApp para escoger a quién enviar. */
export function compartirPorWhatsapp(mensaje: string) {
  const base = celularWeb() ? 'whatsapp://send' : 'https://wa.me/';
  return abrir(`${base}?text=${encodeURIComponent(mensaje)}`, 'Revisa que tengas WhatsApp instalado.');
}
