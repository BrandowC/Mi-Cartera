import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Asistente } from '@/components/Asistente';
import { Aviso, Dato } from '@/components/Basicos';
import {
  PasoCuotas, PasoMonto, calculoDe, datosDeResumen, entradaDe, validarCuotas, validarMontoInteres,
  type Condiciones, type ErroresCondiciones,
} from '@/components/CondicionesPrestamo';
import { EstadoVacio } from '@/components/EstadoVacio';
import { Opciones } from '@/components/Opciones';
import { Pantalla, volver } from '@/components/Pantalla';
import { TablaCuotas } from '@/components/TablaCuotas';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { renovarPrestamo } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useResumenes } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { SOBRE_CORAL } from '@/theme/theme';
import { formatCOP } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import { FRECUENCIAS, type Resumen } from '@/utils/prestamos';

type Paso = 'confirmar' | 'elegir' | 'monto' | 'cuotas' | 'saldo' | 'resumen';

export default function Renovar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resumen = useResumenes().find((r) => r.prestamo.id === id);
  const yaRenovado = useStore((s) => s.renovaciones.some((r) => r.prestamoAnteriorId === id));
  const nombre = useStore((s) => s.clientes.find((c) => c.id === resumen?.prestamo.clienteId)?.nombre);
  const [guardando, setGuardando] = useState(false);

  // Mientras se guarda, el asistente sigue visible aunque el préstamo ya figure como renovado.
  if (!resumen || !nombre || (yaRenovado && !guardando)) {
    return (
      <Pantalla titulo="Renovar" atras>
        <EstadoVacio dibujo="prestamos" titulo={yaRenovado ? 'Este préstamo ya fue renovado' : 'Este préstamo ya no existe'} />
      </Pantalla>
    );
  }
  return <Formulario resumen={resumen} nombre={nombre} alGuardar={setGuardando} />;
}

function Formulario({ resumen, nombre, alGuardar }: { resumen: Resumen; nombre: string; alGuardar: (v: boolean) => void }) {
  const anterior = resumen.prestamo;
  const ejecutar = useStore((s) => s.ejecutar);
  const hoy = useStore((s) => s.hoy);
  const mostrar = useAviso((s) => s.mostrar);

  const iguales: Condiciones = {
    monto: anterior.monto,
    interes: String(anterior.interes).replace('.', ','),
    frecuencia: anterior.frecuencia,
    forma: anterior.forma,
    numCuotas: anterior.numCuotas,
    fechaInicio: hoy,
    horaCobro: anterior.horaCobro ?? '',
  };

  const [indice, setIndice] = useState(0);
  const [modo, setModo] = useState<'igual' | 'cambiar' | null>(null);
  const [descontar, setDescontar] = useState<'si' | 'no' | null>(null);
  const [nuevos, setNuevos] = useState<Condiciones>(iguales);
  const [errores, setErrores] = useState<ErroresCondiciones>({});
  const [error, setError] = useState('');

  const pasos: Paso[] = [
    'confirmar',
    'elegir',
    ...(modo === 'cambiar' ? (['monto', 'cuotas'] as const) : []),
    ...(resumen.saldo > 0 ? (['saldo'] as const) : []),
    'resumen',
  ];
  const paso = pasos[Math.min(indice, pasos.length - 1)];
  const valores = modo === 'cambiar' ? nuevos : iguales;
  const calculo = calculoDe(valores);
  const descuento = descontar === 'si' ? resumen.saldo : 0;
  const efectivo = valores.monto - descuento;

  const cambiar = (cambios: Partial<Condiciones>) => {
    setNuevos((v) => {
      const siguiente = { ...v, ...cambios };
      if (cambios.frecuencia && cambios.frecuencia !== v.frecuencia) {
        const meses = v.numCuotas / FRECUENCIAS[v.frecuencia].porMes;
        siguiente.numCuotas = Math.max(Math.round(meses * FRECUENCIAS[cambios.frecuencia].porMes), 1);
      }
      return siguiente;
    });
    setErrores({});
  };

  const fallar = (mensaje: string) => {
    haptica.error();
    setError(mensaje);
  };

  const avanzar = () => {
    setError('');
    setIndice(indice + 1);
  };

  const siguiente = async () => {
    if (paso === 'elegir' && !modo) return fallar('Escoge una de las dos opciones.');
    if (paso === 'monto' || paso === 'cuotas') {
      const e = paso === 'monto' ? validarMontoInteres(nuevos) : validarCuotas(nuevos);
      setErrores(e);
      if (Object.keys(e).length) return haptica.error();
    }
    if (paso === 'saldo') {
      if (!descontar) return fallar('Escoge si descuentas el saldo o no.');
      if (efectivo < 0) {
        return fallar(`El préstamo nuevo (${formatCOP(valores.monto)}) no alcanza para descontar el saldo. Vuelve y sube el monto.`);
      }
    }
    if (paso !== 'resumen') return avanzar();

    if (efectivo < 0) return fallar('El préstamo nuevo debe cubrir el saldo anterior.');
    alGuardar(true);
    try {
      const nuevoId = await ejecutar(() =>
        renovarPrestamo({
          ...entradaDe(valores),
          clienteId: anterior.clienteId,
          prestamoAnteriorId: anterior.id,
          saldoDescontado: descuento,
        }),
      );
      haptica.exito();
      router.replace(`/prestamo/${nuevoId}`);
      mostrar(`Préstamo renovado. Entrega ${formatCOP(efectivo)}.`);
    } catch (e) {
      alGuardar(false);
      throw e;
    }
  };

  const atras = useCallback(() => {
    setError('');
    setIndice((i) => Math.max(i - 1, 0));
  }, []);

  const preguntas: Record<Paso, string> = {
    confirmar: `¿Quieres renovar el préstamo de ${nombre}?`,
    elegir: '¿Con las mismas condiciones?',
    monto: '¿Cuánto y a qué interés?',
    cuotas: '¿En cuántas cuotas?',
    saldo: `Todavía debe ${formatCOP(resumen.saldo)}`,
    resumen: 'Revisa antes de confirmar',
  };

  return (
    <Asistente
      titulo="Renovar préstamo"
      paso={indice}
      totalPasos={pasos.length}
      pregunta={preguntas[paso]}
      explicacion={paso === 'saldo' ? '¿Lo descuentas del préstamo nuevo?' : undefined}
      textoSiguiente={paso === 'confirmar' ? 'Sí, renovar' : paso === 'resumen' ? 'Confirmar renovación' : undefined}
      iconoSiguiente={paso === 'resumen' ? 'checkmark' : undefined}
      onSiguiente={siguiente}
      onAtras={indice === 0 ? volver : atras}
    >
      {error ? <Aviso tono="rojo" icono="alert-circle" texto={error} /> : null}

      {paso === 'confirmar' ? (
        <Tarjeta>
          <Dato etiqueta="Préstamo actual" valor={formatCOP(anterior.monto)} />
          <Dato etiqueta="Ya pagó" valor={formatCOP(resumen.pagado)} />
          <Dato etiqueta="Saldo pendiente" valor={formatCOP(resumen.saldo)} fuerte />
        </Tarjeta>
      ) : null}

      {paso === 'elegir' ? (
        <>
          <Opciones
            valor={modo}
            onChange={(m) => {
              setModo(m);
              setError('');
            }}
            opciones={[
              { valor: 'igual', nombre: 'Mantener las mismas', detalle: `${formatCOP(anterior.monto)} al ${iguales.interes}% mensual, ${anterior.numCuotas} cuotas` },
              { valor: 'cambiar', nombre: 'Cambiarlas', detalle: 'Otro monto, interés o cuotas' },
            ]}
          />
        </>
      ) : null}

      {paso === 'monto' ? <PasoMonto valores={nuevos} cambiar={cambiar} errores={errores} /> : null}
      {paso === 'cuotas' ? <PasoCuotas valores={nuevos} cambiar={cambiar} errores={errores} /> : null}

      {paso === 'saldo' ? (
        <>
          <Opciones
            valor={descontar}
            onChange={(v) => {
              setDescontar(v);
              setError('');
            }}
            opciones={[
              { valor: 'si', nombre: 'Sí, descontarlo', detalle: 'El préstamo anterior queda pagado' },
              { valor: 'no', nombre: 'No descontarlo', detalle: 'Sigue debiendo el anterior aparte' },
            ]}
          />
          <Tarjeta>
            <Dato etiqueta="Préstamo nuevo" valor={formatCOP(valores.monto)} />
            <Dato etiqueta="Menos saldo anterior" valor={formatCOP(descuento)} />
            <Texto suave>Efectivo a entregar</Texto>
            <Texto tipo="enorme" negrita>{descontar ? formatCOP(Math.max(efectivo, 0)) : '—'}</Texto>
          </Tarjeta>
        </>
      ) : null}

      {paso === 'resumen' ? (
        <>
          <Tarjeta destacada>
            <Texto color={SOBRE_CORAL}>Efectivo a entregar</Texto>
            <Texto tipo="enorme" negrita color={SOBRE_CORAL}>{formatCOP(Math.max(efectivo, 0))}</Texto>
          </Tarjeta>
          <Tarjeta>
            <Dato etiqueta="Préstamo nuevo" valor={formatCOP(valores.monto)} />
            <Dato etiqueta="Saldo descontado" valor={formatCOP(descuento)} />
            {resumen.saldo > 0 && descontar === 'no' ? <Dato etiqueta="Anterior pendiente" valor={formatCOP(resumen.saldo)} /> : null}
            {datosDeResumen(valores, calculo).map(([etiqueta, valor]) => <Dato key={etiqueta} etiqueta={etiqueta} valor={valor} />)}
            <Dato etiqueta="Total a pagar" valor={formatCOP(calculo.total)} fuerte />
          </Tarjeta>
          <Tarjeta>
            <Texto negrita>Tabla de cuotas</Texto>
            <TablaCuotas cuotas={calculo.cuotas} />
          </Tarjeta>
        </>
      ) : null}
    </Asistente>
  );
}
