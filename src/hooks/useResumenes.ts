import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { resumirFondo } from '@/utils/fondos';
import { resumirPrestamo, type Resumen } from '@/utils/prestamos';
import type { Cuota, Pago } from '@/utils/tipos';
import { useStore } from './useStore';

function agrupar<T extends { prestamoId: string }>(filas: T[]) {
  const mapa = new Map<string, T[]>();
  for (const fila of filas) {
    const lista = mapa.get(fila.prestamoId);
    if (lista) lista.push(fila);
    else mapa.set(fila.prestamoId, [fila]);
  }
  return mapa;
}

/** Resumen calculado de cada préstamo (saldo, mora, próxima cuota...). */
export function useResumenes(): Resumen[] {
  const { prestamos, cuotas, pagos, hoy } = useStore(
    useShallow((s) => ({ prestamos: s.prestamos, cuotas: s.cuotas, pagos: s.pagos, hoy: s.hoy })),
  );
  return useMemo(() => {
    const porCuota = agrupar<Cuota>(cuotas);
    const porPago = agrupar<Pago>(pagos);
    return prestamos.map((p) => resumirPrestamo(p, porCuota.get(p.id) ?? [], porPago.get(p.id) ?? [], hoy));
  }, [prestamos, cuotas, pagos, hoy]);
}

export type EstadoCliente = 'aldia' | 'mora' | 'pagado' | 'sinprestamos';

export function estadoDeCliente(resumenes: Resumen[]): EstadoCliente {
  if (!resumenes.length) return 'sinprestamos';
  if (resumenes.some((r) => r.estado === 'mora')) return 'mora';
  return resumenes.some((r) => r.saldo > 0) ? 'aldia' : 'pagado';
}

export function useResumenFondos() {
  const { fondos, pagosFondo, hoy } = useStore(
    useShallow((s) => ({ fondos: s.fondos, pagosFondo: s.pagosFondo, hoy: s.hoy })),
  );
  return useMemo(
    () => fondos.map((f) => resumirFondo(f, pagosFondo.filter((p) => p.fondoId === f.id), hoy)),
    [fondos, pagosFondo, hoy],
  );
}
