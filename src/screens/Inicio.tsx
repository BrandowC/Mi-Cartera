import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { Boton, type Icono } from '@/components/Boton';
import { Dona, Medidor } from '@/components/graficas/Circulares';
import { Barras, Ondas, Radar } from '@/components/graficas/Series';
import { Pantalla } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { useResumenFondos, useResumenes } from '@/hooks/useResumenes';
import { useSesion } from '@/hooks/useSesion';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { SOBRE_CLARO, SOBRE_CORAL, degradadoAmbar, degradadoCoral, degradadoMenta, espacio, radio } from '@/theme/theme';
import { whatsapp } from '@/utils/contacto';
import { diaCorto, fechaCorta, fechaLarga, nombreMes, saludo } from '@/utils/fechas';
import { formatCOP, formatCorto, plural } from '@/utils/formato';
import { mensajeRecordatorio } from '@/utils/mensajes';
import { calcularTablero, razon, type FilaAgenda } from '@/utils/tablero';

const AGENDA_VISIBLE = 5;

/** Tarjeta coral pequeña (las tres de la fila). */
function Ficha({ icono, titulo, valor, detalle, onPress, colores = degradadoCoral, tinta = SOBRE_CORAL }: {
  icono: Icono;
  titulo: string;
  valor: string;
  detalle: string;
  onPress: () => void;
  colores?: [string, string];
  tinta?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}: ${valor}, ${detalle}`}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, borderRadius: radio.l, overflow: 'hidden', padding: espacio.m, minHeight: 128, justifyContent: 'space-between', opacity: pressed ? 0.8 : 1 })}
    >
      <LinearGradient colors={colores} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={StyleSheet.absoluteFill} />
      <Ionicons name={icono} size={28} color={tinta} />
      <View>
        <Texto tipo="mini" color={tinta} numberOfLines={1}>{titulo}</Texto>
        <Texto tipo="titulo" negrita color={tinta}>{valor}</Texto>
        <Texto tipo="mini" color={tinta} numberOfLines={1}>{detalle}</Texto>
      </View>
    </Pressable>
  );
}

function Avance({ titulo, valor, parte, total }: { titulo: string; valor: string; parte: number; total: number }) {
  const c = useTema();
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`${titulo}: ${valor}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: espacio.s }}>
        <Texto tipo="pequena" suave>{titulo}</Texto>
        <Texto tipo="grande" negrita>{valor}</Texto>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.suave, overflow: 'hidden' }}>
        <LinearGradient colors={degradadoCoral} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${razon(parte, total) * 100}%`, height: 8, borderRadius: 4 }} />
      </View>
    </View>
  );
}

function Cifra({ icono, titulo, valor, onPress }: { icono: Icono; titulo: string; valor: string; onPress: () => void }) {
  const c = useTema();
  return (
    <View style={{ flex: 1 }}>
      <Tarjeta onPress={onPress} etiqueta={`${titulo}: ${valor}`} style={{ alignItems: 'center', gap: 2, paddingHorizontal: espacio.s }}>
        <Ionicons name={icono} size={24} color={c.acento} />
        <Texto tipo="mini" suave centrado numberOfLines={1}>{titulo}</Texto>
        <Texto tipo="grande" negrita centrado numberOfLines={1} adjustsFontSizeToFit>{valor}</Texto>
      </Tarjeta>
    </View>
  );
}

function Titulo({ texto, detalle }: { texto: string; detalle?: string }) {
  return (
    <View>
      <Texto tipo="grande" negrita accessibilityRole="header">{texto}</Texto>
      {detalle ? <Texto tipo="mini" suave>{detalle}</Texto> : null}
    </View>
  );
}

/** Fila tipo "LUN | cliente", resaltada en coral si hay que cobrarla ya. */
function FilaCobro({ fila }: { fila: FilaAgenda }) {
  const c = useTema();
  const cliente = useStore((s) => s.clientes.find((x) => x.id === fila.clienteId));
  const resumen = useResumenes().find((r) => r.prestamo.id === fila.prestamoId);
  if (!cliente || !resumen) return null;
  const urgente = fila.tipo !== 'proximo';
  const color = urgente ? SOBRE_CORAL : c.texto;
  const dia = fila.tipo === 'hoy' ? 'HOY' : diaCorto(fila.fecha).toUpperCase();
  const cuando = fila.tipo === 'atrasado'
    ? `${plural(fila.diasAtraso, 'día', 'días')} de atraso`
    : fila.tipo === 'hoy' ? 'Paga hoy' : `Paga el ${Number(fila.fecha.slice(8))}`;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radio.m, overflow: 'hidden', backgroundColor: c.campo, minHeight: 64 }}>
      {urgente ? <LinearGradient colors={degradadoCoral} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${cliente.nombre}, ${formatCOP(fila.valor)}, ${cuando}`}
        onPress={() => router.push(`/prestamo/${fila.prestamoId}`)}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: espacio.m, padding: espacio.m }}
      >
        <Texto tipo="pequena" negrita color={color} style={{ width: 40 }}>{dia}</Texto>
        <View style={{ width: 2, alignSelf: 'stretch', backgroundColor: urgente ? SOBRE_CORAL : c.acento, opacity: 0.5 }} />
        <View style={{ flex: 1 }}>
          <Texto negrita color={color} numberOfLines={1}>{cliente.nombre}</Texto>
          <Texto tipo="mini" color={color} numberOfLines={1}>{formatCOP(fila.valor)} · {cuando}</Texto>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Recordar a ${cliente.nombre} por WhatsApp`}
        onPress={() => whatsapp(cliente.celular, mensajeRecordatorio(cliente, resumen))}
        style={{ width: 44, height: 56, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="logo-whatsapp" size={24} color={color} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Registrar pago de ${cliente.nombre}`}
        onPress={() => router.push(`/pago/nuevo?prestamoId=${fila.prestamoId}`)}
        style={{ width: 52, height: 56, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="checkmark-circle" size={30} color={urgente ? SOBRE_CORAL : c.acento} />
      </Pressable>
    </View>
  );
}

export default function Inicio() {
  const c = useTema();
  const hoy = useStore((s) => s.hoy);
  const nombre = useSesion((s) => s.usuario?.nombre.trim().split(/\s+/)[0] ?? '');
  const datos = useStore(
    useShallow((s) => ({
      clientes: s.clientes, prestamos: s.prestamos, cuotas: s.cuotas, pagos: s.pagos,
      renovaciones: s.renovaciones, fondos: s.fondos, pagosFondo: s.pagosFondo,
    })),
  );
  const resumenes = useResumenes();
  const fondos = useResumenFondos();
  const [todaLaAgenda, setTodaLaAgenda] = useState(false);
  const t = useMemo(() => calcularTablero(datos, resumenes, hoy), [datos, resumenes, hoy]);

  const debo = fondos.reduce((s, f) => s + f.capitalPendiente, 0);
  const interesMes = fondos.reduce((s, f) => s + f.interesMensual, 0);
  const interesPagado = fondos.reduce((s, f) => s + f.interesPagado, 0);
  const proximoPago = fondos.filter((f) => f.capitalPendiente > 0).map((f) => f.proximaFecha).sort()[0];
  const porcentaje = (n: number) => `${Math.round(razon(n, t.estados.total) * 100)}%`;
  const verClientes = (filtro: string) => router.push({ pathname: '/clientes', params: { filtro } });
  const agenda = todaLaAgenda ? t.agenda : t.agenda.slice(0, AGENDA_VISIBLE);
  const mes = nombreMes(hoy);

  return (
    <Pantalla marca titulo={nombre ? `${saludo()}, ${nombre}` : saludo()} subtitulo={`Hoy es ${fechaLarga(hoy)}`}>
      {!datos.clientes.length ? (
        <Tarjeta>
          <Titulo texto="¡Empecemos! 🚀" detalle="Crea tu primer cliente y aquí verás tus gráficas." />
          <Boton icono="person-add" titulo="Crear cliente" onPress={() => router.push('/cliente/nuevo')} />
        </Tarjeta>
      ) : null}

      <Tarjeta indice={0} etiqueta="Plata que me prestaron" onPress={() => router.push('/capital')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
          <Ionicons name="wallet" size={30} color={c.acento} />
          <View style={{ flex: 1 }}>
            <Texto negrita>Plata que me prestaron</Texto>
            <Texto tipo="pequena" suave>
              {debo > 0 ? `Debes ${formatCOP(debo)} · interés al mes ${formatCOP(interesMes)}` : 'Lleva la cuenta de lo que debes tú'}
            </Texto>
            {proximoPago ? <Texto tipo="pequena" negrita color={c.acento}>Próximo pago: {fechaCorta(proximoPago)}</Texto> : null}
          </View>
          <Ionicons name="chevron-forward" size={22} color={c.acento} />
        </View>
      </Tarjeta>

      <Tarjeta indice={0}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.l }}>
          <Dona valor={t.mes.avance} />
          <View style={{ flex: 1, gap: espacio.s }}>
            <View>
              <Texto tipo="pequena" suave>Recaudo del mes</Texto>
              <Texto tipo="grande" negrita style={{ textTransform: 'uppercase' }}>{mes}</Texto>
            </View>
            <Avance titulo="Recibido" valor={formatCorto(t.mes.recaudado)} parte={t.mes.recaudado} total={t.mes.programado} />
            <Texto tipo="mini" suave>Falta {formatCOP(t.mes.programado - t.mes.recaudado)}</Texto>
          </View>
        </View>
      </Tarjeta>

      <View style={{ flexDirection: 'row', gap: espacio.m }}>
        <Ficha colores={degradadoMenta} tinta={SOBRE_CLARO} icono="happy" titulo="Al día" valor={porcentaje(t.estados.aldia)} detalle={plural(t.estados.aldia, 'préstamo', 'préstamos')} onPress={() => verClientes('aldia')} />
        <Ficha colores={degradadoAmbar} tinta={SOBRE_CLARO} icono="hourglass" titulo="Por vencer" valor={porcentaje(t.estados.porvencer)} detalle={plural(t.estados.porvencer, 'préstamo', 'préstamos')} onPress={() => router.push('/prestamos')} />
        <Ficha icono="warning" titulo="En mora" valor={porcentaje(t.estados.mora)} detalle={plural(t.estados.clientesEnMora, 'cliente', 'clientes')} onPress={() => verClientes('mora')} />
      </View>

      <Tarjeta indice={1}>
        <Titulo texto="Agenda de cobros" detalle="Atrasados, hoy y próximos 14 días" />
        {agenda.length ? (
          agenda.map((fila) => <FilaCobro key={fila.prestamoId} fila={fila} />)
        ) : (
          <Texto suave>No tienes cobros pendientes. ✅</Texto>
        )}
        {t.agenda.length > AGENDA_VISIBLE ? (
          <Boton compacto variante="texto" titulo={todaLaAgenda ? 'Ver menos' : `Ver los ${t.agenda.length} cobros`} onPress={() => setTodaLaAgenda(!todaLaAgenda)} />
        ) : null}
      </Tarjeta>

      <Tarjeta indice={2}>
        <Titulo texto="Últimos 7 días" />
        <Ondas datos={t.semana} />
      </Tarjeta>

      <Tarjeta indice={3} style={{ gap: espacio.l }}>
        <Avance titulo="Cobrado hoy" valor={formatCOP(t.cobradoHoy)} parte={t.cobradoHoy} total={t.metaHoy} />
        <Avance titulo="Ganancia en intereses" valor={formatCOP(t.ganancia)} parte={t.ganancia} total={t.gananciaEsperada} />
      </Tarjeta>

      <View style={{ flexDirection: 'row', gap: espacio.m }}>
        <Cifra icono="cash" titulo="Prestado" valor={formatCorto(t.prestadoActivo)} onPress={() => router.push('/prestamos')} />
        <Cifra icono="trending-up" titulo="Ganancia neta" valor={formatCorto(t.ganancia - interesPagado)} onPress={() => router.push('/ganancia')} />
        <Cifra icono="people" titulo="Clientes" valor={String(datos.clientes.length)} onPress={() => router.push('/clientes')} />
      </View>

      <Tarjeta indice={4}>
        <Titulo texto="Por cobrar" />
        <Medidor valor={t.recuperado} titulo={formatCOP(t.porCobrar)} detalle={plural(t.estados.total, 'préstamo activo', 'préstamos activos')} />
      </Tarjeta>

      <Tarjeta indice={5}>
        <Titulo texto="Salud de tu cartera" />
        <Radar ejes={t.salud} />
      </Tarjeta>

      <Tarjeta indice={6}>
        <Titulo texto="Cobros por mes" detalle="Plata recibida en los últimos 8 meses" />
        <Barras datos={t.meses} />
      </Tarjeta>
    </Pantalla>
  );
}
