/** Cifras del dashboard de inicio. Funciones puras. */
import { diaCorto, finMes, inicioMes, mesCorto, sumarDias, sumarMeses } from './fechas';
import type { Resumen } from './prestamos';
import type { Datos } from './tipos';

/** Parte de un total, siempre entre 0 y 1. */
export const razon = (parte: number, total: number) => (total > 0 ? Math.min(Math.max(parte / total, 0), 1) : 0);

export interface FilaAgenda {
  prestamoId: string;
  clienteId: string;
  fecha: string;
  valor: number;
  tipo: 'atrasado' | 'hoy' | 'proximo';
  diasAtraso: number;
}

export interface Tablero {
  mes: { programado: number; recaudado: number; avance: number };
  estados: { aldia: number; porvencer: number; mora: number; total: number; clientesEnMora: number };
  semana: { etiqueta: string; cobrado: number; prestado: number }[];
  meses: { etiqueta: string; cobrado: number }[];
  cobradoHoy: number;
  metaHoy: number;
  ganancia: number;
  gananciaEsperada: number;
  prestadoActivo: number;
  porCobrar: number;
  recuperado: number;
  salud: { nombre: string; valor: number }[];
  agenda: FilaAgenda[];
}

const sumar = <T>(lista: T[], de: (x: T) => number) => lista.reduce((s, x) => s + de(x), 0);

export function calcularTablero(datos: Datos, resumenes: Resumen[], hoy: string): Tablero {
  const activos = resumenes.filter((r) => r.saldo > 0);
  const cobros = datos.pagos.filter((p) => p.tipo === 'abono');
  const cobradoEntre = (desde: string, hasta: string) =>
    sumar(cobros.filter((p) => p.fecha >= desde && p.fecha <= hasta), (p) => p.valor);

  const todas = resumenes.flatMap((r) => r.cuotas);
  const delMes = todas.filter((c) => c.fecha >= inicioMes(hoy) && c.fecha <= finMes(hoy));
  const programado = sumar(delMes, (c) => c.valor);
  const recaudado = sumar(delMes, (c) => c.pagado);
  const hastaHoy = todas.filter((c) => c.fecha <= hoy);

  const clientesActivos = new Set(activos.map((r) => r.prestamo.clienteId));
  const clientesEnMora = new Set(activos.filter((r) => r.estado === 'mora').map((r) => r.prestamo.clienteId));

  const semana = Array.from({ length: 7 }, (_, i) => {
    const dia = sumarDias(hoy, i - 6);
    return {
      etiqueta: diaCorto(dia),
      cobrado: cobradoEntre(dia, dia),
      prestado: sumar(datos.prestamos.filter((p) => p.fechaInicio === dia), (p) => p.monto),
    };
  });

  const meses = Array.from({ length: 8 }, (_, i) => {
    const primero = sumarMeses(inicioMes(hoy), i - 7);
    return { etiqueta: mesCorto(primero), cobrado: cobradoEntre(primero, finMes(primero)) };
  });

  const ganancia = sumar(resumenes, (r) => r.interesCobrado);
  const gananciaEsperada = sumar(resumenes, (r) => r.prestamo.interesTotal);
  const cobradoHoy = cobradoEntre(hoy, hoy);
  const capitalDevuelto = sumar(resumenes, (r) => r.pagado - r.interesCobrado);

  const agenda: FilaAgenda[] = [];
  const limite = sumarDias(hoy, 14);
  for (const r of activos) {
    const base = { prestamoId: r.prestamo.id, clienteId: r.prestamo.clienteId };
    if (r.paraHoy > 0) {
      const primera = r.cuotas.find((c) => c.falta > 0)!;
      agenda.push({ ...base, fecha: primera.fecha, valor: r.paraHoy, tipo: r.vencido > 0 ? 'atrasado' : 'hoy', diasAtraso: r.diasAtraso });
    } else if (r.proxima && r.proxima.fecha <= limite) {
      agenda.push({ ...base, fecha: r.proxima.fecha, valor: r.proxima.falta, tipo: 'proximo', diasAtraso: 0 });
    }
  }
  // Primero lo atrasado (más antiguo), luego hoy y lo que viene.
  agenda.sort((a, b) => a.fecha.localeCompare(b.fecha));

  return {
    mes: { programado, recaudado, avance: razon(recaudado, programado) },
    estados: {
      aldia: activos.filter((r) => r.estado === 'aldia').length,
      porvencer: activos.filter((r) => r.estado === 'porvencer').length,
      mora: activos.filter((r) => r.estado === 'mora').length,
      total: activos.length,
      clientesEnMora: clientesEnMora.size,
    },
    semana,
    meses,
    cobradoHoy,
    metaHoy: cobradoHoy + sumar(activos, (r) => r.paraHoy),
    ganancia,
    gananciaEsperada,
    prestadoActivo: sumar(activos, (r) => r.prestamo.monto),
    porCobrar: sumar(activos, (r) => r.saldo),
    recuperado: razon(sumar(activos, (r) => r.pagado), sumar(activos, (r) => r.prestamo.total)),
    salud: [
      { nombre: 'Recaudo del mes', valor: razon(recaudado, programado) },
      { nombre: 'Puntualidad', valor: razon(sumar(hastaHoy, (c) => c.pagado), sumar(hastaHoy, (c) => c.valor)) },
      { nombre: 'Clientes al día', valor: razon(clientesActivos.size - clientesEnMora.size, clientesActivos.size) },
      { nombre: 'Ganancia', valor: razon(ganancia, gananciaEsperada) },
      { nombre: 'Capital devuelto', valor: razon(capitalDevuelto, sumar(resumenes, (r) => r.prestamo.monto)) },
      { nombre: 'Terminados', valor: razon(resumenes.length - activos.length, resumenes.length) },
    ],
    agenda,
  };
}
