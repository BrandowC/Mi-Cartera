/**
 * Qué avisos de cobro se programan. Lógica pura, separada de las notificaciones.
 *
 * Regla: a la hora elegida solo suena el aviso de los días en que VENCE alguna
 * cuota sin pagar. Un día sin vencimientos no genera aviso, aunque el
 * interruptor esté activado. Si hay plata atrasada, el aviso la menciona.
 */
import { deISO, sumarDias } from './fechas';
import { formatCOP, plural } from './formato';
import type { Resumen } from './prestamos';

/** Cuántos días hacia adelante se programan (iPhone permite hasta 64 avisos). */
export const DIAS_PROGRAMADOS = 30;

export interface AvisoCobro {
  cuando: Date;
  titulo: string;
  cuerpo: string;
}

export function planDeAvisos(resumenes: Resumen[], hoy: string, ahora: Date, hora: number): AvisoCobro[] {
  const cuotas = resumenes.flatMap((r) => r.cuotas.filter((c) => c.falta > 0));
  const avisos: AvisoCobro[] = [];

  for (let i = 0; i < DIAS_PROGRAMADOS; i++) {
    const dia = sumarDias(hoy, i);
    const cuando = deISO(dia);
    cuando.setHours(hora, 0, 0, 0);
    if (cuando.getTime() <= ahora.getTime()) continue;

    const delDia = cuotas.filter((c) => c.fecha === dia);
    if (!delDia.length) continue;
    const atrasado = cuotas.filter((c) => c.fecha < dia).reduce((s, c) => s + c.falta, 0);
    const total = delDia.reduce((s, c) => s + c.falta, 0);

    avisos.push({
      cuando,
      titulo: 'Cobros de hoy',
      cuerpo:
        `Tienes ${plural(delDia.length, 'cobro', 'cobros')} por ${formatCOP(total)}.` +
        (atrasado > 0 ? ` Además hay ${formatCOP(atrasado)} atrasados.` : ''),
    });
  }
  return avisos;
}
