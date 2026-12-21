import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, type ComponentRef } from 'react';
import { Platform, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';
import { BarraCohete } from '@/components/BarraCohete';
import { Boton } from '@/components/Boton';
import { EstadoVacio } from '@/components/EstadoVacio';
import { Logo } from '@/components/Logo';
import { Pantalla, volver } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { borrar } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useStore } from '@/hooks/useStore';
import { espacio, marca, radio } from '@/theme/theme';
import { whatsapp } from '@/utils/contacto';
import { avisar, confirmar, mensajeDeError } from '@/utils/dialogos';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, formatCedula } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import { mensajeRecibo } from '@/utils/mensajes';
import { razon } from '@/utils/tablero';

/** Fila del recibo con colores fijos para que la imagen se vea igual en modo oscuro. */
function Linea({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espacio.m, paddingVertical: espacio.s, borderBottomWidth: 1, borderBottomColor: marca.claro }}>
      <Texto color="#4C6D77">{etiqueta}</Texto>
      <Texto negrita color={marca.oscuro} style={{ flexShrink: 1, textAlign: 'right' }}>{valor}</Texto>
    </View>
  );
}

export default function Recibo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pago = useStore((s) => s.pagos.find((p) => p.id === id));
  const pagos = useStore((s) => s.pagos);
  const prestamo = useStore((s) => s.prestamos.find((p) => p.id === pago?.prestamoId));
  const cliente = useStore((s) => s.clientes.find((c) => c.id === prestamo?.clienteId));
  // Si el saldo se descontó en una renovación, los pagos anteriores ya no se pueden borrar.
  const renovado = useStore((s) => s.renovaciones.some((r) => r.prestamoAnteriorId === pago?.prestamoId && r.saldoDescontado > 0));
  const ejecutar = useStore((s) => s.ejecutar);
  const mostrar = useAviso((s) => s.mostrar);
  const tarjeta = useRef<ComponentRef<typeof View>>(null);

  if (!pago || !prestamo || !cliente) {
    return (
      <Pantalla titulo="Recibo" atras>
        <EstadoVacio dibujo="cobros" titulo="Este pago ya no existe" />
      </Pantalla>
    );
  }

  // Saldo que quedó justo después de este pago.
  const pagadoHasta = pagos
    .filter((p) => p.prestamoId === prestamo.id && (p.fecha < pago.fecha || (p.fecha === pago.fecha && p.creado <= pago.creado)))
    .reduce((s, p) => s + p.valor, 0);
  const saldo = Math.max(prestamo.total - pagadoHasta, 0);

  const compartirImagen = async () => {
    try {
      if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
        avisar('No disponible', 'Compartir la imagen funciona en el celular.');
        return;
      }
      const uri = await captureRef(tarjeta, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri.startsWith('file:') ? uri : `file://${uri}`, { mimeType: 'image/png', UTI: 'public.png' });
    } catch (e) {
      avisar('No se pudo compartir', mensajeDeError(e));
    }
  };

  const eliminar = async () => {
    if (!(await confirmar('¿Borrar este pago?', 'El saldo del préstamo volverá a subir.', 'Sí, borrar', true))) return;
    try {
      const deshacer = await ejecutar(() => borrar('pagos', pago.id));
      haptica.exito();
      volver();
      mostrar('Pago borrado', () => ejecutar(deshacer));
    } catch (e) {
      avisar('No se pudo borrar', mensajeDeError(e));
    }
  };

  return (
    <Pantalla titulo="Recibo" atras>
      <Tarjeta>
        <Texto tipo="grande" negrita centrado>{saldo <= 0 ? '🎉 ¡Terminó de pagar!' : '✅ Pago registrado'}</Texto>
        <BarraCohete grande parte={prestamo.total - saldo} total={prestamo.total} desde={razon(prestamo.total - saldo - pago.valor, prestamo.total)} />
        <Texto tipo="pequena" suave centrado>{saldo > 0 ? `Le falta ${formatCOP(saldo)}` : 'No debe nada de este préstamo.'}</Texto>
      </Tarjeta>
      <Animated.View entering={ZoomIn.duration(300)}>
        <View ref={tarjeta} collapsable={false} style={{ backgroundColor: '#FFFFFF', borderRadius: radio.l, padding: espacio.xl, gap: espacio.s, borderWidth: 1, borderColor: marca.durazno }}>
          <View style={{ alignItems: 'center', gap: espacio.xs }}>
            <Logo tamano={64} />
            <Texto tipo="grande" negrita color={marca.oscuro}>Recibo de pago</Texto>
            <Texto tipo="enorme" negrita color={'#C8453A'}>{formatCOP(pago.valor)}</Texto>
          </View>
          <Linea etiqueta="Cliente" valor={cliente.nombre} />
          <Linea etiqueta="Cédula" valor={formatCedula(cliente.cedula)} />
          <Linea etiqueta="Fecha" valor={fechaCorta(pago.fecha)} />
          <Linea etiqueta="Tipo" valor={pago.tipo === 'renovacion' ? 'Descuento por renovación' : 'Pago recibido'} />
          <Linea etiqueta="Saldo pendiente" valor={formatCOP(saldo)} />
          {pago.nota ? <Linea etiqueta="Nota" valor={pago.nota} /> : null}
        </View>
      </Animated.View>
      <Boton icono="logo-whatsapp" titulo="Enviar por WhatsApp" onPress={() => whatsapp(cliente.celular, mensajeRecibo(cliente, pago, saldo))} />
      <Boton variante="secundario" icono="image" titulo="Compartir imagen" onPress={compartirImagen} />
      <Boton variante="secundario" icono="document-text" titulo="Ver préstamo" onPress={() => router.replace(`/prestamo/${prestamo.id}`)} />
      {pago.tipo === 'abono' && !renovado ? <Boton variante="peligro" icono="trash" titulo="Borrar pago" onPress={eliminar} /> : null}
    </Pantalla>
  );
}
