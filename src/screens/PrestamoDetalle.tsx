import { router, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';
import { Dato, Insignia, Seccion } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import { EstadoVacio } from '@/components/EstadoVacio';
import { BarraCohete } from '@/components/BarraCohete';
import { NumeroAnimado } from '@/components/NumeroAnimado';
import { Pantalla, volver } from '@/components/Pantalla';
import { SelectorHora } from '@/components/SelectorHora';
import { TablaCuotas } from '@/components/TablaCuotas';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { borrarPrestamo, cambiarHoraCobro } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useResumenes } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { SOBRE_CORAL } from '@/theme/theme';
import { whatsapp } from '@/utils/contacto';
import { avisar, confirmar, mensajeDeError } from '@/utils/dialogos';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, formatPorcentaje, plural } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import { mensajeRecordatorio } from '@/utils/mensajes';
import { FORMAS, FRECUENCIAS } from '@/utils/prestamos';

export default function PrestamoDetalle() {
  const c = useTema();
  const { id } = useLocalSearchParams<{ id: string }>();
  const resumen = useResumenes().find((r) => r.prestamo.id === id);
  const clientes = useStore((s) => s.clientes);
  const pagos = useStore((s) => s.pagos);
  const renovaciones = useStore((s) => s.renovaciones);
  const ejecutar = useStore((s) => s.ejecutar);
  const avisosActivos = useStore((s) => s.ajustes.recordatorios);
  const mostrar = useAviso((s) => s.mostrar);
  const cliente = clientes.find((x) => x.id === resumen?.prestamo.clienteId);

  if (!resumen || !cliente) {
    return (
      <Pantalla titulo="Préstamo" atras>
        <EstadoVacio dibujo="prestamos" titulo="Este préstamo ya no existe" />
      </Pantalla>
    );
  }

  const p = resumen.prestamo;
  const susPagos = pagos.filter((x) => x.prestamoId === p.id);
  const renovadoEn = renovaciones.find((r) => r.prestamoAnteriorId === p.id);
  const vieneDe = renovaciones.find((r) => r.prestamoNuevoId === p.id);
  const ofrecerRenovar = !renovadoEn && (resumen.casiPagado || resumen.saldo <= 0);

  const eliminar = async () => {
    const extra = vieneDe?.saldoDescontado
      ? ` El saldo descontado (${formatCOP(vieneDe.saldoDescontado)}) volverá al préstamo anterior.`
      : '';
    if (!(await confirmar('¿Borrar este préstamo?', `Se borrarán sus cuotas y pagos.${extra}`, 'Sí, borrar', true))) return;
    try {
      const deshacer = await ejecutar(() => borrarPrestamo(p.id));
      haptica.exito();
      volver();
      mostrar('Préstamo borrado', () => ejecutar(deshacer));
    } catch (e) {
      avisar('No se pudo borrar', mensajeDeError(e));
    }
  };

  return (
    <Pantalla titulo={cliente.nombre} subtitulo={`Préstamo del ${fechaCorta(p.fechaInicio)}`} atras>
      <Tarjeta>
        <Insignia
          estado={resumen.estado}
          texto={resumen.estado === 'mora' ? `En mora: ${plural(resumen.diasAtraso, 'día', 'días')}` : resumen.estado === 'aldia' && resumen.pagoHoy ? 'Pagó hoy' : undefined}
        />
        <Texto suave>Saldo pendiente</Texto>
        <NumeroAnimado valor={resumen.saldo} tipo="enorme" negrita />
        <BarraCohete grande parte={resumen.pagado} total={p.total} mora={resumen.estado === 'mora'} />
        <Texto tipo="pequena" suave>
          Pagado {formatCOP(resumen.pagado)} de {formatCOP(p.total)} · {resumen.cuotasPagadas} de {resumen.cuotas.length} cuotas
        </Texto>
        {resumen.vencido > 0 ? <Texto negrita color={c.rojo}>Vencido: {formatCOP(resumen.vencido)}</Texto> : null}
      </Tarjeta>

      {ofrecerRenovar ? (
        <Tarjeta destacada>
          <Texto tipo="grande" negrita color={SOBRE_CORAL}>¿Quieres renovar el préstamo de {cliente.nombre}?</Texto>
          <Boton variante="secundario" icono="refresh" titulo="Sí, renovar" onPress={() => router.push(`/prestamo/renovar?id=${p.id}`)} />
        </Tarjeta>
      ) : null}

      {resumen.saldo > 0 ? (
        <>
          <Boton icono="cash" titulo="Registrar pago o abono" onPress={() => router.push(`/pago/nuevo?prestamoId=${p.id}`)} />
          <Boton variante="secundario" icono="logo-whatsapp" titulo="Enviar recordatorio" onPress={() => whatsapp(cliente.celular, mensajeRecordatorio(cliente, resumen))} />
          {!renovadoEn && !ofrecerRenovar ? (
            <Boton variante="secundario" icono="refresh" titulo="Renovar préstamo" onPress={() => router.push(`/prestamo/renovar?id=${p.id}`)} />
          ) : null}
        </>
      ) : null}
      <Boton variante="texto" icono="person" titulo="Ver perfil del cliente" onPress={() => router.push(`/cliente/${cliente.id}`)} />

      {renovadoEn ? (
        <Tarjeta etiqueta="Ver préstamo nuevo" onPress={() => router.push(`/prestamo/${renovadoEn.prestamoNuevoId}`)}>
          <Texto negrita>Renovado el {fechaCorta(renovadoEn.fecha)}</Texto>
          <Texto tipo="pequena" suave>Toca para ver el préstamo nuevo.</Texto>
        </Tarjeta>
      ) : null}

      {resumen.saldo > 0 ? (
        <Tarjeta>
          <SelectorHora valor={p.horaCobro ?? ''} onChange={(hora) => ejecutar(() => cambiarHoraCobro(p.id, hora))} />
          {!avisosActivos ? <Boton compacto variante="texto" icono="notifications" titulo="Activar los avisos en Ajustes" onPress={() => router.push('/ajustes')} /> : null}
        </Tarjeta>
      ) : null}

      <Seccion titulo="Condiciones" />
      <Tarjeta>
        <Dato etiqueta="Monto prestado" valor={formatCOP(p.monto)} />
        <Dato etiqueta="Interés mensual" valor={formatPorcentaje(p.interes)} />
        <Dato etiqueta="Interés total" valor={formatCOP(p.interesTotal)} />
        <Dato etiqueta="Interés cobrado" valor={formatCOP(resumen.interesCobrado)} />
        <Dato etiqueta="Frecuencia" valor={FRECUENCIAS[p.frecuencia].nombre} />
        <Dato etiqueta="Forma de cobro" valor={FORMAS[p.forma].nombre} />
        <Dato etiqueta="Total a pagar" valor={formatCOP(p.total)} fuerte />
        {vieneDe ? (
          <>
            <Dato etiqueta="Descontado del anterior" valor={formatCOP(vieneDe.saldoDescontado)} />
            <Dato etiqueta="Efectivo entregado" valor={formatCOP(vieneDe.efectivoEntregado)} />
            <Boton compacto variante="texto" titulo="Ver préstamo anterior" onPress={() => router.push(`/prestamo/${vieneDe.prestamoAnteriorId}`)} />
          </>
        ) : null}
      </Tarjeta>

      <Seccion titulo="Cuotas" />
      <Tarjeta>
        <TablaCuotas cuotas={resumen.cuotas} />
      </Tarjeta>

      <Seccion titulo="Pagos" />
      <Tarjeta>
        {susPagos.length ? (
          susPagos.map((pago) => (
            <Pressable key={pago.id} accessibilityRole="button" accessibilityLabel={`Ver recibo de ${formatCOP(pago.valor)}`} onPress={() => router.push(`/pago/${pago.id}`)} style={{ minHeight: 52, justifyContent: 'center' }}>
              <Dato etiqueta={`${fechaCorta(pago.fecha)}${pago.tipo === 'renovacion' ? ' (renovación)' : ''}  ›`} valor={formatCOP(pago.valor)} />
            </Pressable>
          ))
        ) : (
          <Texto suave>Todavía no hay pagos.</Texto>
        )}
      </Tarjeta>

      <Boton variante="peligro" icono="trash" titulo="Borrar préstamo" onPress={eliminar} />
    </Pantalla>
  );
}
