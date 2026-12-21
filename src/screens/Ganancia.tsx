import { router } from 'expo-router';
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Boton } from '@/components/Boton';
import { Dato } from '@/components/Basicos';
import { NumeroAnimado } from '@/components/NumeroAnimado';
import { Pantalla } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { useResumenFondos, useResumenes } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { SOBRE_CORAL } from '@/theme/theme';
import { formatCOP } from '@/utils/formato';
import { gananciaPorMes } from '@/utils/ganancia';

/** Cuentas de la ganancia: lo que cobras, lo que pagas por la plata prestada y lo que te queda. */
export default function Ganancia() {
  const c = useTema();
  const { cuotas, pagos, pagosFondo, hoy } = useStore(
    useShallow((s) => ({ cuotas: s.cuotas, pagos: s.pagos, pagosFondo: s.pagosFondo, hoy: s.hoy })),
  );
  const resumenes = useResumenes();
  const fondos = useResumenFondos();

  const cobrado = resumenes.reduce((s, r) => s + r.interesCobrado, 0);
  const esperado = resumenes.reduce((s, r) => s + r.prestamo.interesTotal, 0);
  const pagado = fondos.reduce((s, f) => s + f.interesPagado, 0);
  const aunDebo = fondos.reduce((s, f) => s + f.interesPendiente, 0);
  const alMes = fondos.reduce((s, f) => s + f.interesMensual, 0);
  const neta = cobrado - pagado;
  const meses = useMemo(() => gananciaPorMes(cuotas, pagos, pagosFondo, hoy), [cuotas, pagos, pagosFondo, hoy]);
  const colorNeta = (n: number) => (n < 0 ? c.rojo : undefined);

  return (
    <Pantalla atras titulo="Mi ganancia" subtitulo="Lo que cobras menos lo que pagas">
      <Tarjeta destacada>
        <Texto color={SOBRE_CORAL}>Ganancia neta hasta hoy</Texto>
        <NumeroAnimado valor={neta} tipo="enorme" negrita color={SOBRE_CORAL} />
        <Texto color={SOBRE_CORAL}>Interés cobrado menos interés pagado</Texto>
      </Tarjeta>

      <Tarjeta>
        <Texto tipo="grande" negrita>Cómo se calcula</Texto>
        <Dato etiqueta="Interés que cobraste prestando" valor={formatCOP(cobrado)} />
        <Dato etiqueta="Interés que pagaste por la plata que te prestaron" valor={`− ${formatCOP(pagado)}`} />
        <Dato etiqueta="Ganancia neta" valor={formatCOP(neta)} fuerte color={colorNeta(neta)} />
      </Tarjeta>

      <Tarjeta>
        <Texto tipo="grande" negrita>Lo que viene</Texto>
        <Dato etiqueta="Interés que aún falta cobrar" valor={formatCOP(Math.max(esperado - cobrado, 0))} />
        <Dato etiqueta="Interés que pagas cada mes por lo que te prestaron" valor={formatCOP(alMes)} />
        {aunDebo > 0 ? <Dato etiqueta="Interés atrasado que ya debes pagar" valor={formatCOP(aunDebo)} color={c.rojo} /> : null}
      </Tarjeta>

      <Texto tipo="grande" negrita>Mes por mes</Texto>
      {meses.map((m, i) => (
        <Tarjeta key={m.inicio} indice={i}>
          <Texto negrita style={{ textTransform: 'capitalize' }}>{m.nombre}</Texto>
          <Dato etiqueta="Cobraste en intereses" valor={formatCOP(m.ganado)} />
          <Dato etiqueta="Pagaste en intereses" valor={`− ${formatCOP(m.pagado)}`} />
          <Dato etiqueta="Te quedó" valor={formatCOP(m.neta)} fuerte color={colorNeta(m.neta)} />
        </Tarjeta>
      ))}

      <Boton variante="texto" titulo="Ver la plata que me prestaron" onPress={() => router.push('/capital')} />
    </Pantalla>
  );
}
