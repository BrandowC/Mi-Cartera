/** Utilidades de formato en español de Colombia (sin depender de Intl). */

export function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

/** 3000000 -> "3.000.000" */
export function formatMiles(valor: number | string): string {
  const numero = typeof valor === 'number' ? Math.round(Math.abs(valor)).toString() : soloDigitos(valor);
  if (!numero) return '';
  return numero.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 3000000 -> "$3.000.000" */
export function formatCOP(valor: number): string {
  const redondo = Math.round(Number.isFinite(valor) ? valor : 0);
  return `${redondo < 0 ? '-' : ''}$${formatMiles(redondo)}`;
}

/** Para tarjetas pequeñas: $3,5 M · $290 mil */
export function formatCorto(valor: number): string {
  const n = Math.round(valor);
  if (Math.abs(n) >= 999_500) return `$${String(Math.round(n / 100_000) / 10).replace('.', ',')} M`;
  if (Math.abs(n) >= 10_000) return `$${Math.round(n / 1000)} mil`;
  return formatCOP(n);
}

export function parseDinero(texto: string): number {
  const digitos = soloDigitos(texto).slice(0, 12);
  return digitos ? Number(digitos) : 0;
}

/** "1234567890" -> "1.234.567.890" */
export function formatCedula(cedula: string): string {
  return formatMiles(soloDigitos(cedula));
}

/** "3001234567" -> "300 123 4567" */
export function formatCelular(celular: string): string {
  const d = soloDigitos(celular).slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(' ');
}

/** Acepta "2,5" o "2.5". Devuelve NaN si no es un número válido. */
export function parsePorcentaje(texto: string): number {
  const limpio = texto.trim().replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(limpio) ? Number(limpio) : NaN;
}

export function formatPorcentaje(valor: number): string {
  return `${String(Math.round(valor * 100) / 100).replace('.', ',')}%`;
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  const primera = partes[0][0];
  const segunda = partes.length > 1 ? partes[partes.length > 2 ? 2 : 1][0] : '';
  return (primera + segunda).toUpperCase();
}

/** Texto sin tildes y en minúsculas, para buscar. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}
