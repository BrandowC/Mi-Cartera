/** Las fechas se guardan como "AAAA-MM-DD" en hora local. */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const dos = (n: number) => String(n).padStart(2, '0');

export function aISO(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

/** Se usa el mediodía para evitar saltos por cambios de horario. */
export function deISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d, 12, 0, 0, 0);
}

export function hoyISO(): string {
  return aISO(new Date());
}

export function sumarDias(iso: string, dias: number): string {
  const f = deISO(iso);
  f.setDate(f.getDate() + dias);
  return aISO(f);
}

/** Suma meses sin pasarse del último día (31 ene + 1 = 28 feb). */
export function sumarMeses(iso: string, meses: number): string {
  const f = deISO(iso);
  const dia = f.getDate();
  const destino = new Date(f.getFullYear(), f.getMonth() + meses, 1, 12);
  const ultimo = new Date(destino.getFullYear(), destino.getMonth() + 1, 0, 12).getDate();
  destino.setDate(Math.min(dia, ultimo));
  return aISO(destino);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((deISO(hasta).getTime() - deISO(desde).getTime()) / 86_400_000);
}

/** "30 nov 2026" */
export function fechaCorta(iso: string): string {
  const f = deISO(iso);
  return `${f.getDate()} ${MESES[f.getMonth()].slice(0, 3)} ${f.getFullYear()}`;
}

/** "lunes 30 de noviembre" */
export function fechaLarga(iso: string): string {
  const f = deISO(iso);
  return `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`;
}

export function nombreMes(iso: string): string {
  const f = deISO(iso);
  return `${MESES[f.getMonth()]} ${f.getFullYear()}`;
}

export function mesCorto(iso: string): string {
  return MESES[deISO(iso).getMonth()].slice(0, 3);
}

export function diaCorto(iso: string): string {
  return DIAS[deISO(iso).getDay()].slice(0, 3);
}

/** Lunes de la semana de la fecha dada. */
export function inicioSemana(iso: string): string {
  const dia = deISO(iso).getDay();
  return sumarDias(iso, dia === 0 ? -6 : 1 - dia);
}

export function inicioMes(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function finMes(iso: string): string {
  return sumarDias(sumarMeses(inicioMes(iso), 1), -1);
}

export function saludo(hora = new Date().getHours()): string {
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** "07:30" -> "7:30 a. m." */
export function formatHora(hora: string): string {
  const [h, m] = hora.split(':').map(Number);
  return `${h % 12 || 12}:${dos(m)} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
