/** Textos listos para enviar por WhatsApp. */
import { fechaCorta } from './fechas';
import { formatCOP, plural } from './formato';
import type { Resumen } from './prestamos';
import type { Cliente, Pago } from './tipos';

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? '';

export function mensajeRecordatorio(cliente: Cliente, r: Resumen): string {
  const inicio = `Hola ${primerNombre(cliente.nombre)}, le saludo cordialmente.`;
  let cuerpo: string;
  if (r.vencido > 0) {
    cuerpo = `Le recuerdo que tiene un pago pendiente de ${formatCOP(r.paraHoy)} con ${plural(r.diasAtraso, 'día', 'días')} de atraso.`;
  } else if (r.paraHoy > 0) {
    cuerpo = `Le recuerdo que hoy tiene un pago de ${formatCOP(r.paraHoy)}.`;
  } else if (r.proxima) {
    cuerpo = `Le recuerdo que su próximo pago es de ${formatCOP(r.proxima.falta)} el ${fechaCorta(r.proxima.fecha)}.`;
  } else {
    cuerpo = 'Su préstamo está al día. ¡Gracias!';
  }
  return `${inicio} ${cuerpo}\nSaldo total: ${formatCOP(r.saldo)}.\nMuchas gracias.`;
}

export function mensajeRecibo(cliente: Cliente, pago: Pago, saldoDespues: number): string {
  return [
    '*Recibo de pago*',
    `Cliente: ${cliente.nombre}`,
    `Fecha: ${fechaCorta(pago.fecha)}`,
    `${pago.tipo === 'renovacion' ? 'Descontado por renovación' : 'Valor recibido'}: ${formatCOP(pago.valor)}`,
    `Saldo pendiente: ${formatCOP(saldoDespues)}`,
    saldoDespues <= 0 ? 'Préstamo pagado por completo. ¡Gracias!' : '¡Gracias por su pago!',
  ].join('\n');
}
