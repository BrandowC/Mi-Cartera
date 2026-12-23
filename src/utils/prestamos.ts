/** Reglas de negocio: cuotas, saldos, mora e intereses. Funciones puras. */
import { deISO, diasEntre, sumarDias, sumarMeses } from './fechas';
import type { Cuota, FormaCobro, Frecuencia, Pago, Prestamo } from './tipos';

export const FRECUENCIAS: Record<Frecuencia, { nombre: string; detalle: string; porMes: number; dias: number }> = {
  diario: { nombre: 'Diario', detalle: 'De lunes a sábado', porMes: 26, dias: 1 },
  cada5: { nombre: 'Cada 5 días', detalle: '6 cobros al mes', porMes: 6, dias: 5 },
  semanal: { nombre: 'Semanal', detalle: 'Cada 8 días, mismo día', porMes: 4, dias: 7 },
  quincenal: { nombre: 'Quincenal', detalle: 'Cada 15 días', porMes: 2, dias: 15 },
  mensual: { nombre: 'Mensual', detalle: 'Una vez al mes', porMes: 1, dias: 30 },
};

export const LISTA_FRECUENCIAS = Object.keys(FRECUENCIAS) as Frecuencia[];

export const FORMAS: Record<FormaCobro, { nombre: string; detalle: string }> = {
  cuota: { nombre: 'Capital e interés', detalle: 'Cada cobro baja la deuda' },
  interes: { nombre: 'Solo interés', detalle: 'El capital se paga al final' },
};

export const MAX_CUOTAS = 730;

/** Referencia de usura (% mensual) para la alerta. La vigente la certifica la Superfinanciera cada mes. */
export const TASA_REFERENCIA = 2;

export interface EntradaCalculo {
  monto: number;
  interes: number;
  frecuencia: Frecuencia;
  forma: FormaCobro;
  numCuotas: number;
  fechaInicio: string;
  /** Valor de cuota ya acordado (préstamos que venían de antes). Manda sobre el interés. */
  cuotaPactada?: number;
}

export interface CuotaCalculada {
  numero: number;
  fecha: string;
  valor: number;
  interes: number;
}

export interface Calculo {
  meses: number;
  /** Porcentaje mensual: el digitado o el que resulta de la cuota pactada. */
  interes: number;
  interesTotal: number;
  total: number;
  valorCuota: number;
  valorUltima: number;
  cuotas: CuotaCalculada[];
}

const esDomingo = (iso: string) => deISO(iso).getDay() === 0;

/**
 * Los domingos nunca se cobra. En los préstamos diarios se cuentan solo los días
 * de lunes a sábado; en los demás, un cobro que caiga domingo pasa al lunes.
 */
export function fechaDeCuota(inicio: string, frecuencia: Frecuencia, numero: number): string {
  if (frecuencia === 'diario') {
    let fecha = inicio;
    for (let cobros = 0; cobros < numero; ) {
      fecha = sumarDias(fecha, 1);
      if (!esDomingo(fecha)) cobros++;
    }
    return fecha;
  }
  const fecha = frecuencia === 'mensual'
    ? sumarMeses(inicio, numero)
    : sumarDias(inicio, FRECUENCIAS[frecuencia].dias * numero);
  return esDomingo(fecha) ? sumarDias(fecha, 1) : fecha;
}

/** Reparte un total en n partes enteras que suman exactamente el total. */
function repartir(total: number, n: number): number[] {
  let base = Math.round(total / n / 100) * 100;
  if (base <= 0 || total - base * (n - 1) <= 0) base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? total - base * (n - 1) : base));
}

/**
 * Interés simple mensual: monto × % × meses, donde los meses salen del número
 * de cuotas y la frecuencia (4 cuotas quincenales = 2 meses).
 */
export function calcularCuotas(e: EntradaCalculo): Calculo {
  const n = Math.min(Math.max(Math.floor(e.numCuotas) || 1, 1), MAX_CUOTAS);
  const meses = n / FRECUENCIAS[e.frecuencia].porMes;
  const monto = Math.max(Math.round(e.monto) || 0, 0);
  const pactada = e.forma === 'cuota' ? Math.max(Math.round(e.cuotaPactada || 0), 0) : 0;
  const interesTotal = pactada
    ? Math.max(pactada * n - monto, 0)
    : Math.round((monto * Math.max(e.interes || 0, 0) * meses) / 100);
  const total = pactada ? pactada * n : monto + interesTotal;
  const interes = pactada && monto ? Math.round((interesTotal / monto / meses) * 10000) / 100 : Math.max(e.interes || 0, 0);

  let valores: number[];
  let intereses: number[];
  if (e.forma === 'interes') {
    intereses = repartir(interesTotal, n);
    valores = intereses.map((v, i) => (i === n - 1 ? v + monto : v));
  } else {
    valores = pactada ? Array<number>(n).fill(pactada) : repartir(total, n);
    let acumulado = 0;
    let repartido = 0;
    intereses = valores.map((valor) => {
      acumulado += valor;
      const hasta = total ? Math.round((interesTotal * acumulado) / total) : 0;
      const parte = hasta - repartido;
      repartido = hasta;
      return parte;
    });
  }

  const cuotas = valores.map((valor, i) => ({
    numero: i + 1,
    fecha: fechaDeCuota(e.fechaInicio, e.frecuencia, i + 1),
    valor,
    interes: intereses[i],
  }));

  return { meses, interes, interesTotal, total, valorCuota: valores[0], valorUltima: valores[n - 1], cuotas };
}

export type EstadoCuota = 'pagada' | 'vencida' | 'hoy' | 'parcial' | 'pendiente';

export interface CuotaConEstado extends Cuota {
  pagado: number;
  falta: number;
  estado: EstadoCuota;
  diasAtraso: number;
}

export type EstadoPrestamo = 'aldia' | 'porvencer' | 'mora' | 'pagado' | 'renovado';

export interface Resumen {
  prestamo: Prestamo;
  cuotas: CuotaConEstado[];
  pagado: number;
  saldo: number;
  /** Plata vencida (antes de hoy) que falta por pagar. */
  vencido: number;
  /** Vencido más lo que toca hoy. */
  paraHoy: number;
  diasAtraso: number;
  cuotasPagadas: number;
  proxima?: CuotaConEstado;
  interesCobrado: number;
  estado: EstadoPrestamo;
  casiPagado: boolean;
  /** Ya abonó hoy y no le queda nada vencido ni para hoy. */
  pagoHoy: boolean;
}

/** Interés incluido en los primeros `pagado` pesos del préstamo. */
export function interesIncluido(cuotas: Cuota[], pagado: number): number {
  let resto = pagado;
  let interes = 0;
  for (const c of cuotas) {
    if (resto <= 0) break;
    const aplicado = Math.min(resto, c.valor);
    interes += c.valor ? Math.round((c.interes * aplicado) / c.valor) : 0;
    resto -= aplicado;
  }
  return interes;
}

/** Los pagos se aplican a las cuotas en orden, de la más antigua a la más nueva. */
export function resumirPrestamo(prestamo: Prestamo, cuotas: Cuota[], pagos: Pago[], hoy: string): Resumen {
  const ordenadas = [...cuotas].sort((a, b) => a.numero - b.numero);
  const pagado = pagos.reduce((s, p) => s + p.valor, 0);
  let disponible = pagado;

  const conEstado: CuotaConEstado[] = ordenadas.map((c) => {
    const aplicado = Math.min(disponible, c.valor);
    disponible -= aplicado;
    const falta = c.valor - aplicado;
    let estado: EstadoCuota = 'pendiente';
    if (falta <= 0) estado = 'pagada';
    else if (c.fecha < hoy) estado = 'vencida';
    else if (c.fecha === hoy) estado = 'hoy';
    else if (aplicado > 0) estado = 'parcial';
    return { ...c, pagado: aplicado, falta, estado, diasAtraso: estado === 'vencida' ? diasEntre(c.fecha, hoy) : 0 };
  });

  const saldo = Math.max(prestamo.total - pagado, 0);
  const vencidas = conEstado.filter((c) => c.estado === 'vencida');
  const vencido = vencidas.reduce((s, c) => s + c.falta, 0);
  const paraHoy = vencido + conEstado.filter((c) => c.estado === 'hoy').reduce((s, c) => s + c.falta, 0);
  const proxima = conEstado.find((c) => c.falta > 0);

  const pagoHoy = paraHoy <= 0 && pagos.some((p) => p.tipo === 'abono' && p.fecha === hoy);
  let estado: EstadoPrestamo = 'aldia';
  if (saldo <= 0) estado = pagos.some((p) => p.tipo === 'renovacion') ? 'renovado' : 'pagado';
  else if (vencidas.length) estado = 'mora';
  else if (!pagoHoy && proxima && diasEntre(hoy, proxima.fecha) <= 2) estado = 'porvencer';

  const cuotasPagadas = conEstado.filter((c) => c.estado === 'pagada').length;

  return {
    prestamo,
    cuotas: conEstado,
    pagado,
    saldo,
    vencido,
    paraHoy,
    diasAtraso: vencidas.length ? vencidas[0].diasAtraso : 0,
    cuotasPagadas,
    proxima,
    interesCobrado: interesIncluido(ordenadas, pagado),
    estado,
    pagoHoy,
    casiPagado: saldo > 0 && (conEstado.length - cuotasPagadas <= 1 || pagado >= prestamo.total * 0.75),
  };
}
