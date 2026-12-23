/** Tarjetas de préstamo y de cliente que se usan en varias pantallas. */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { useBorrarCliente } from '@/hooks/useBorrarCliente';
import { espacio } from '@/theme/theme';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, plural } from '@/utils/formato';
import { FRECUENCIAS, type Resumen } from '@/utils/prestamos';
import type { Cliente } from '@/utils/tipos';
import { BarraCohete } from './BarraCohete';
import { Avatar, Insignia } from './Basicos';
import { Boton } from './Boton';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

export function TarjetaPrestamo({ resumen, cliente, indice }: { resumen: Resumen; cliente?: Cliente; indice?: number }) {
  const { prestamo: p, proxima } = resumen;
  const nombre = cliente?.nombre ?? 'Cliente';
  return (
    <Tarjeta indice={indice} etiqueta={`Préstamo de ${nombre}`} onPress={() => router.push(`/prestamo/${p.id}`)}>
      <View style={{ flexDirection: 'row', gap: espacio.m, alignItems: 'center' }}>
        <Avatar nombre={nombre} foto={cliente?.foto} tamano={46} />
        <View style={{ flex: 1 }}>
          <Texto negrita numberOfLines={1}>{nombre}</Texto>
          <Texto tipo="pequena" suave>{formatCOP(p.monto)} · {FRECUENCIAS[p.frecuencia].nombre}</Texto>
        </View>
        <Insignia
          estado={resumen.estado}
          texto={resumen.estado === 'mora' ? `Mora ${plural(resumen.diasAtraso, 'día', 'días')}` : resumen.estado === 'aldia' && resumen.pagoHoy ? 'Pagó hoy' : undefined}
        />
      </View>
      <BarraCohete parte={resumen.pagado} total={p.total} mora={resumen.estado === 'mora'} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espacio.m }}>
        <Texto tipo="pequena" suave>Saldo: <Texto tipo="pequena" negrita>{formatCOP(resumen.saldo)}</Texto></Texto>
        <Texto tipo="pequena" suave>
          {proxima ? `Próximo: ${fechaCorta(proxima.fecha)}` : `${resumen.cuotasPagadas} de ${resumen.cuotas.length} cuotas`}
        </Texto>
      </View>
    </Tarjeta>
  );
}

export function TarjetaCliente({ cliente, estado, saldo, indice }: {
  cliente: Cliente;
  estado: 'aldia' | 'mora' | 'pagado' | 'sinprestamos';
  saldo: number;
  indice?: number;
}) {
  const c = useTema();
  const borrarCliente = useBorrarCliente();
  return (
    <Tarjeta indice={indice}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ver a ${cliente.nombre}`}
        onPress={() => router.push(`/cliente/${cliente.id}`)}
        style={{ flexDirection: 'row', gap: espacio.m, alignItems: 'center' }}
      >
        <Avatar nombre={cliente.nombre} foto={cliente.foto} />
        <View style={{ flex: 1, gap: 4 }}>
          <Texto negrita numberOfLines={1}>{cliente.nombre}</Texto>
          <Insignia estado={estado} />
        </View>
        {saldo > 0 ? <Texto negrita>{formatCOP(saldo)}</Texto> : null}
        <Ionicons name="chevron-forward" size={22} color={c.acento} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: espacio.s }}>
        <Boton compacto variante="secundario" icono="create" titulo="Editar" onPress={() => router.push(`/cliente/nuevo?id=${cliente.id}`)} style={{ flex: 1 }} />
        <Boton compacto variante="peligro" icono="trash" titulo="Borrar" onPress={() => borrarCliente(cliente, saldo)} style={{ flex: 1 }} />
      </View>
    </Tarjeta>
  );
}
