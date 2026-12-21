import { useCallback } from 'react';
import { borrar } from '@/db/repositorio';
import { avisar, confirmar, mensajeDeError } from '@/utils/dialogos';
import { formatCOP } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import type { Cliente } from '@/utils/tipos';
import { useAviso } from './useAviso';
import { useStore } from './useStore';

/** Pide confirmación, borra el cliente y permite deshacer. Devuelve si se borró. */
export function useBorrarCliente() {
  const ejecutar = useStore((s) => s.ejecutar);
  const mostrar = useAviso((s) => s.mostrar);
  return useCallback(
    async (cliente: Cliente, saldo: number): Promise<boolean> => {
      const mensaje = saldo > 0
        ? `Todavía debe ${formatCOP(saldo)}. Se borrarán también sus préstamos y pagos.`
        : 'Se borrarán también sus préstamos y pagos.';
      if (!(await confirmar(`¿Borrar a ${cliente.nombre}?`, mensaje, 'Sí, borrar', true))) return false;
      try {
        const deshacer = await ejecutar(() => borrar('clientes', cliente.id));
        haptica.exito();
        mostrar('Cliente borrado', () => ejecutar(deshacer));
        return true;
      } catch (e) {
        avisar('No se pudo borrar', mensajeDeError(e));
        return false;
      }
    },
    [ejecutar, mostrar],
  );
}
