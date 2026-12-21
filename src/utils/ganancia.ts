/** Ganancia mes a mes: lo que cobras prestando menos lo que pagas por la plata que te prestaron. */
import { finMes, inicioMes, nombreMes, sumarDias, sumarMeses } from './fechas';
import { interesIncluido } from './prestamos';
import type { Cuota, Pago, PagoFondo } from './tipos';

export interface MesGanancia {
  /** Primer día del mes (ISO). */
  inicio: string;
  nombre: string;
  /** Interés que cobraste ese mes a tus clientes. */
  ganado: number;
  /** Interés que pagaste ese mes a quienes te prestaron. */
  pagado: number;
  neta: number;
}

export function gananciaPorMes(
  cuotas: Cuota[],
  pagos: Pago[],
  pagosFondo: PagoFondo[],
  hoy: string,
  cantidad = 6,
): MesGanancia[] {
  const cuotasDe = new Map<string, Cuota[]>();
  for (const c of cuotas) {
    const lista = cuotasDe.get(c.prestamoId);
    if (lista) lista.push(c);
    else cuotasDe.set(c.prestamoId, [c]);
  }
  const pagosDe = new Map<string, Pago[]>();
  for (const p of pagos) {
    const lista = pagosDe.get(p.prestamoId);
    if (lista) lista.push(p);
    else pagosDe.set(p.prestamoId, [p]);
  }

  /** Interés cobrado en total hasta una fecha (los pagos se aplican a las cuotas más antiguas primero). */
  const cobradoHasta = (fecha: string) => {
    let total = 0;
    for (const [prestamoId, lista] of pagosDe) {
      const pagado = lista.filter((p) => p.fecha <= fecha).reduce((s, p) => s + p.valor, 0);
      const ordenadas = [...(cuotasDe.get(prestamoId) ?? [])].sort((a, b) => a.numero - b.numero);
      total += interesIncluido(ordenadas, pagado);
    }
    return total;
  };

  const interesesFondo = pagosFondo.filter((p) => p.tipo === 'interes');
  const meses: MesGanancia[] = [];
  for (let i = 0; i < cantidad; i++) {
    const inicio = sumarMeses(inicioMes(hoy), -i);
    const fin = finMes(inicio);
    const ganado = cobradoHasta(fin) - cobradoHasta(sumarDias(inicio, -1));
    const pagado = interesesFondo.filter((p) => p.fecha >= inicio && p.fecha <= fin).reduce((s, p) => s + p.valor, 0);
    meses.push({ inicio, nombre: nombreMes(inicio), ganado, pagado, neta: ganado - pagado });
  }
  return meses;
}
