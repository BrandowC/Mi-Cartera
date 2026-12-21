import { router } from 'expo-router';
import { View } from 'react-native';
import { BotonFlotante, Dato, Insignia } from '@/components/Basicos';
import { EstadoVacio } from '@/components/EstadoVacio';
import { NumeroAnimado } from '@/components/NumeroAnimado';
import { Pantalla } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { useResumenFondos } from '@/hooks/useResumenes';
import { SOBRE_CORAL } from '@/theme/theme';
import { formatCOP, formatPorcentaje } from '@/utils/formato';
import { fechaCorta } from '@/utils/fechas';

export default function Capital() {
  const fondos = useResumenFondos();
  const debo = fondos.reduce((s, f) => s + f.capitalPendiente, 0);
  const mensual = fondos.reduce((s, f) => s + f.interesMensual, 0);
  const atrasado = fondos.reduce((s, f) => s + f.interesPendiente, 0);

  return (
    <View style={{ flex: 1 }}>
      <Pantalla
        atras
        titulo="Me prestaron"
        subtitulo="La plata que tú debes"
        flotante={<BotonFlotante titulo="Anotar plata" onPress={() => router.push('/capital/nuevo')} />}
      >
        <Tarjeta destacada>
          <Texto color={SOBRE_CORAL}>Debes en total</Texto>
          <NumeroAnimado valor={debo} tipo="enorme" negrita color={SOBRE_CORAL} />
          <Texto color={SOBRE_CORAL}>Interés cada mes: {formatCOP(mensual)}</Texto>
          {atrasado > 0 ? <Texto negrita color={SOBRE_CORAL}>Interés por pagar ahora: {formatCOP(atrasado)}</Texto> : null}
        </Tarjeta>
        {!fondos.length ? (
          <EstadoVacio dibujo="capital" titulo="No has anotado préstamos que te hicieron" texto="Anota quién te prestó, cuánto y a qué interés." />
        ) : (
          fondos.map((f, i) => (
            <Tarjeta key={f.fondo.id} indice={i} etiqueta={f.fondo.nombre} onPress={() => router.push(`/capital/${f.fondo.id}`)}>
              <Texto tipo="grande" negrita>{f.fondo.nombre}</Texto>
              <Insignia
                estado={f.saldado ? 'pagado' : f.interesPendiente > 0 ? 'porvencer' : 'aldia'}
                texto={f.saldado ? 'Devuelto' : f.interesPendiente > 0 ? `Debes ${formatCOP(f.interesPendiente)} de interés` : 'Al día'}
              />
              <Dato etiqueta="Capital que debes" valor={formatCOP(f.capitalPendiente)} />
              <Dato etiqueta={`Interés al mes (${formatPorcentaje(f.fondo.interes)})`} valor={formatCOP(f.interesMensual)} />
              {!f.saldado && f.capitalPendiente > 0 ? <Dato etiqueta="Próxima fecha" valor={fechaCorta(f.proximaFecha)} /> : null}
            </Tarjeta>
          ))
        )}
      </Pantalla>
    </View>
  );
}
