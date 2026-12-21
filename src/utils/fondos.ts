/** Cuentas de la plata que le prestaron al dueño de la app. */
import { sumarMeses } from './fechas';
import type { Fondo, PagoFondo } from './tipos';

export interface ResumenFondo {
  fondo: Fondo;
  capitalPendiente: number;
  interesMensual: number;
  interesCausado: number;
  interesPagado: number;
  interesPendiente: number;
  proximaFecha: string;
  saldado: boolean;
}

export function resumirFondo(fondo: Fondo, pagos: PagoFondo[], hoy: string): ResumenFondo {
  const capital = pagos.filter((p) => p.tipo === 'capital');
  const interesPagado = pagos.filter((p) => p.tipo === 'interes').reduce((s, p) => s + p.valor, 0);
  const capitalEn = (fecha: string) =>
    Math.max(fondo.monto - capital.filter((p) => p.fecha < fecha).reduce((s, p) => s + p.valor, 0), 0);
  const capitalPendiente = Math.max(fondo.monto - capital.reduce((s, p) => s + p.valor, 0), 0);

  // Cada mes cumplido causa interés sobre el capital que se debía en ese momento.
  let interesCausado = 0;
  let mes = 1;
  let fecha = sumarMeses(fondo.fecha, mes);
  while (fecha <= hoy && mes <= 600) {
    interesCausado += Math.round((capitalEn(fecha) * fondo.interes) / 100);
    mes += 1;
    fecha = sumarMeses(fondo.fecha, mes);
  }

  const interesPendiente = Math.max(interesCausado - interesPagado, 0);
  return {
    fondo,
    capitalPendiente,
    interesMensual: Math.round((capitalPendiente * fondo.interes) / 100),
    interesCausado,
    interesPagado,
    interesPendiente,
    proximaFecha: fecha,
    saldado: capitalPendiente <= 0 && interesPendiente <= 0,
  };
}
