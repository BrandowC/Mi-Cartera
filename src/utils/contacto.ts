import { Linking } from 'react-native';
import { avisar } from './dialogos';
import { soloDigitos } from './formato';

async function abrir(url: string, fallo: string) {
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
  const texto = mensaje ? `?text=${encodeURIComponent(mensaje)}` : '';
  return abrir(`https://wa.me/${completo}${texto}`, 'Revisa que tengas WhatsApp instalado.');
}

/** Abre WhatsApp para escoger a quién enviar. */
export function compartirPorWhatsapp(mensaje: string) {
  return abrir(`https://wa.me/?text=${encodeURIComponent(mensaje)}`, 'Revisa que tengas WhatsApp instalado.');
}
