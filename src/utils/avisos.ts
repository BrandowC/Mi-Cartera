/**
 * Qué avisos se programan. Lógica pura, separada de las notificaciones.
 *
 * Cobros: suenan los días en que VENCE alguna cuota sin pagar, a la hora del
 * préstamo o, si no tiene, a la hora general. Si hay plata atrasada, el primer
 * aviso del día la menciona. Pagos propios: el día en que se cumple el interés
 * de la plata que le prestaron.
 */
import { deISO, formatHora, sumarDias, sumarMeses } from './fechas';
import { formatCOP, plural } from './formato';
import type { ResumenFondo } from './fondos';
import type { Resumen } from './prestamos';

/** Cuántos días hacia adelante se programan (iPhone permite hasta 64 avisos). */
export const DIAS_PROGRAMADOS = 30;
export const MAX_AVISOS = 60;

export interface AvisoCobro {
  cuando: Date;
  titulo: string;
  cuerpo: string;
}

/** Interés que hay que pagar ese día a quien prestó; 0 si no toca o ya se pagó. */
function interesDelDia(f: ResumenFondo, dia: string, hoy: string): number {
  if (f.capitalPendiente <= 0) return 0;
  let mes = 1;
  while (mes <= 600 && sumarMeses(f.fondo.fecha, mes) < dia) mes++;
  if (sumarMeses(f.fondo.fecha, mes) !== dia) return 0;
  if (dia === hoy) return f.interesPendiente;
  // Si ya adelantó el interés de este mes, no se le recuerda.
  return f.interesPagado - f.interesCausado >= f.interesMensual ? 0 : f.interesMensual;
}

export function planDeAvisos(
  resumenes: Resumen[],
  hoy: string,
  ahora: Date,
  hora: number,
  fondos: ResumenFondo[] = [],
): AvisoCobro[] {
  const general = `${String(hora).padStart(2, '0')}:00`;
  const cuotas = resumenes.flatMap((r) =>
    r.cuotas.filter((c) => c.falta > 0).map((c) => ({ fecha: c.fecha, falta: c.falta, hora: r.prestamo.horaCobro || general })),
  );
  const avisos: AvisoCobro[] = [];
  const momento = (dia: string, reloj: string) => {
    const cuando = deISO(dia);
    const [h, m] = reloj.split(':').map(Number);
    cuando.setHours(h, m, 0, 0);
    return cuando;
  };

  for (let i = 0; i < DIAS_PROGRAMADOS; i++) {
    const dia = sumarDias(hoy, i);
    const delDia = cuotas.filter((c) => c.fecha === dia);
    const atrasado = cuotas.filter((c) => c.fecha < dia).reduce((s, c) => s + c.falta, 0);

    [...new Set(delDia.map((c) => c.hora))].sort().forEach((reloj, orden) => {
      const cuando = momento(dia, reloj);
      if (cuando.getTime() <= ahora.getTime()) return;
      const grupo = delDia.filter((c) => c.hora === reloj);
      const total = grupo.reduce((s, c) => s + c.falta, 0);
      avisos.push({
        cuando,
        titulo: reloj === general ? 'Cobros de hoy' : `Cobro de las ${formatHora(reloj)}`,
        cuerpo:
          `Tienes ${plural(grupo.length, 'cobro', 'cobros')} por ${formatCOP(total)}.` +
          (orden === 0 && atrasado > 0 ? ` Además hay ${formatCOP(atrasado)} atrasados.` : ''),
      });
    });

    const pagos = fondos.map((f) => interesDelDia(f, dia, hoy)).filter((v) => v > 0);
    const cuando = momento(dia, general);
    if (pagos.length && cuando.getTime() > ahora.getTime()) {
      avisos.push({
        cuando,
        titulo: 'Hoy te toca pagar',
        cuerpo: `Interés de la plata que te prestaron: ${formatCOP(pagos.reduce((s, v) => s + v, 0))}.`,
      });
    }
  }
  // iPhone y el servidor aceptan una cantidad limitada: primero los más próximos.
  return avisos.sort((a, b) => a.cuando.getTime() - b.cuando.getTime()).slice(0, MAX_AVISOS);
}
