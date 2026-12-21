import type { ComponentProps } from 'react';
import { useAnimado } from '@/hooks/useAnimado';
import { formatCOP } from '@/utils/formato';
import { Texto } from './Texto';

/** Cuenta desde el valor anterior hasta el nuevo. */
export function NumeroAnimado({ valor, dinero = true, ...texto }: { valor: number; dinero?: boolean } & ComponentProps<typeof Texto>) {
  const mostrado = Math.round(useAnimado(valor, 700));
  return (
    <Texto numberOfLines={1} adjustsFontSizeToFit {...texto}>
      {dinero ? formatCOP(mostrado) : String(mostrado)}
    </Texto>
  );
}
