import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Dato, Seccion } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import { CampoDinero } from '@/components/Campos';
import { EstadoVacio } from '@/components/EstadoVacio';
import { Chips } from '@/components/Opciones';
import { Pantalla, volver } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { borrar, registrarPagoFondo } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useResumenFondos } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { espacio } from '@/theme/theme';
import { llamar, whatsapp } from '@/utils/contacto';
import { avisar, confirmar, mensajeDeError } from '@/utils/dialogos';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, formatPorcentaje } from '@/utils/formato';
import { haptica } from '@/utils/haptica';

export default function CapitalDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resumen = useResumenFondos().find((f) => f.fondo.id === id);
  const todos = useStore((s) => s.pagosFondo);
  const ejecutar = useStore((s) => s.ejecutar);
  const mostrar = useAviso((s) => s.mostrar);
  const [tipo, setTipo] = useState<'interes' | 'capital'>('interes');
  const [valor, setValor] = useState(0);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  if (!resumen) {
    return (
      <Pantalla titulo="Me prestaron" atras>
        <EstadoVacio dibujo="capital" titulo="Este registro ya no existe" />
      </Pantalla>
    );
  }
  const f = resumen.fondo;
  const pagos = todos.filter((p) => p.fondoId === f.id);

  const pagar = async () => {
    if (valor <= 0) return setError('Escribe cuánto le pagaste.');
    if (tipo === 'capital' && valor > resumen.capitalPendiente) {
      return setError(`Solo debes ${formatCOP(resumen.capitalPendiente)} de capital.`);
    }
    const nombreTipo = tipo === 'interes' ? 'de interés' : 'de capital';
    if (!(await confirmar('¿Registrar pago?', `${formatCOP(valor)} ${nombreTipo} a ${f.nombre}.`, 'Registrar'))) return;
    setGuardando(true);
    try {
      await ejecutar(() => registrarPagoFondo({ fondoId: f.id, valor, tipo }));
      haptica.exito();
      setValor(0);
      mostrar('Pago registrado');
    } catch (e) {
      avisar('No se pudo guardar', mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (tabla: 'fondos' | 'pagosFondo', idFila: string) => {
    const esFondo = tabla === 'fondos';
    if (!(await confirmar(esFondo ? '¿Borrar este registro?' : '¿Borrar este pago?', esFondo ? 'Se borrarán también sus pagos.' : '', 'Sí, borrar', true))) return;
    try {
      const deshacer = await ejecutar(() => borrar(tabla, idFila));
      haptica.exito();
      if (esFondo) volver();
      mostrar('Borrado', () => ejecutar(deshacer));
    } catch (e) {
      avisar('No se pudo borrar', mensajeDeError(e));
    }
  };

  return (
    <Pantalla titulo={f.nombre} subtitulo={`Te prestó el ${fechaCorta(f.fecha)}`} atras>
      <Tarjeta>
        <Dato etiqueta="Te prestó" valor={formatCOP(f.monto)} />
        <Dato etiqueta="Capital que debes" valor={formatCOP(resumen.capitalPendiente)} fuerte />
        <Dato etiqueta={`Interés al mes (${formatPorcentaje(f.interes)})`} valor={formatCOP(resumen.interesMensual)} />
        <Dato etiqueta="Interés pagado" valor={formatCOP(resumen.interesPagado)} />
        <Dato etiqueta="Interés por pagar" valor={formatCOP(resumen.interesPendiente)} fuerte />
        {resumen.capitalPendiente > 0 ? <Dato etiqueta="Próxima fecha" valor={fechaCorta(resumen.proximaFecha)} /> : null}
        {f.notas ? <Texto suave>Notas: {f.notas}</Texto> : null}
      </Tarjeta>

      {f.telefono ? (
        <View style={{ flexDirection: 'row', gap: espacio.s }}>
          <Boton compacto variante="secundario" icono="call" titulo="Llamar" onPress={() => llamar(f.telefono)} style={{ flex: 1 }} />
          <Boton compacto variante="secundario" icono="logo-whatsapp" titulo="WhatsApp" onPress={() => whatsapp(f.telefono)} style={{ flex: 1 }} />
        </View>
      ) : null}

      <Seccion titulo="Registrar un pago tuyo" />
      <Tarjeta>
        <Chips
          valor={tipo}
          onChange={(t) => {
            setTipo(t);
            setError('');
          }}
          opciones={[
            { valor: 'interes', nombre: 'Pagué interés' },
            { valor: 'capital', nombre: 'Devolví capital' },
          ]}
        />
        <CampoDinero
          etiqueta="Valor"
          valor={valor}
          onChange={(v) => {
            setValor(v);
            setError('');
          }}
          error={error}
        />
        {tipo === 'interes' ? (
          <Boton compacto variante="texto" titulo={`Usar ${formatCOP(resumen.interesPendiente || resumen.interesMensual)}`} onPress={() => setValor(resumen.interesPendiente || resumen.interesMensual)} />
        ) : null}
        <Boton icono="checkmark" titulo="Registrar" cargando={guardando} onPress={pagar} />
      </Tarjeta>

      {pagos.length ? (
        <>
          <Seccion titulo="Tus pagos" />
          <Tarjeta>
            {pagos.map((p) => (
              <View key={p.id}>
                <Dato etiqueta={`${fechaCorta(p.fecha)} · ${p.tipo === 'interes' ? 'Interés' : 'Capital'}`} valor={formatCOP(p.valor)} />
                <Boton compacto variante="texto" titulo="Borrar este pago" onPress={() => eliminar('pagosFondo', p.id)} />
              </View>
            ))}
          </Tarjeta>
        </>
      ) : null}

      <Boton variante="secundario" icono="create" titulo="Editar" onPress={() => router.push(`/capital/nuevo?id=${f.id}`)} />
      <Boton variante="peligro" icono="trash" titulo="Borrar registro" onPress={() => eliminar('fondos', f.id)} />
    </Pantalla>
  );
}
