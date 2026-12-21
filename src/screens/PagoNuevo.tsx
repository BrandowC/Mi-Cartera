import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Asistente } from '@/components/Asistente';
import { Aviso, Dato } from '@/components/Basicos';
import { Campo, CampoDinero } from '@/components/Campos';
import { EstadoVacio } from '@/components/EstadoVacio';
import { Opciones, type Opcion } from '@/components/Opciones';
import { Pantalla } from '@/components/Pantalla';
import { SelectorFecha } from '@/components/SelectorFecha';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { borrar, registrarPago } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useResumenes } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { formatCOP } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import type { Resumen } from '@/utils/prestamos';

export default function PagoNuevo() {
  const { prestamoId } = useLocalSearchParams<{ prestamoId: string }>();
  const resumen = useResumenes().find((r) => r.prestamo.id === prestamoId);
  const nombre = useStore((s) => s.clientes.find((c) => c.id === resumen?.prestamo.clienteId)?.nombre);
  const [guardando, setGuardando] = useState(false);

  if (!resumen || !nombre || (resumen.saldo <= 0 && !guardando)) {
    return (
      <Pantalla titulo="Registrar pago" atras>
        <EstadoVacio dibujo="cobros" titulo={resumen ? 'Este préstamo ya está pagado' : 'Este préstamo ya no existe'} />
      </Pantalla>
    );
  }
  return <Formulario resumen={resumen} nombre={nombre} alGuardar={setGuardando} />;
}

type Tipo = 'cuota' | 'saldo' | 'otro';

function Formulario({ resumen, nombre, alGuardar }: { resumen: Resumen; nombre: string; alGuardar: (v: boolean) => void }) {
  const ejecutar = useStore((s) => s.ejecutar);
  const hoy = useStore((s) => s.hoy);
  const mostrar = useAviso((s) => s.mostrar);
  const sugerido = resumen.paraHoy || resumen.proxima?.falta || resumen.saldo;

  const [paso, setPaso] = useState(0);
  const [tipo, setTipo] = useState<Tipo>('cuota');
  const [otro, setOtro] = useState(0);
  const [fecha, setFecha] = useState(hoy);
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const valor = tipo === 'cuota' ? sugerido : tipo === 'saldo' ? resumen.saldo : otro;
  const estadoPago = valor >= resumen.saldo
    ? { tono: 'verde' as const, icono: 'trophy' as const, texto: 'Con este pago queda todo pagado', nota: 'Pagó todo el préstamo' }
    : valor >= sugerido
      ? { tono: 'verde' as const, icono: 'checkmark-circle' as const, texto: 'Pago completo', nota: 'Pago completo' }
      : { tono: 'amarillo' as const, icono: 'alert-circle' as const, texto: `Pago incompleto: faltan ${formatCOP(sugerido - valor)} de la cuota`, nota: 'Pago incompleto' };

  const opciones: Opcion<Tipo>[] = [
    { valor: 'cuota', nombre: `${resumen.vencido ? 'Todo lo pendiente a hoy' : 'La cuota'}: ${formatCOP(sugerido)}` },
    ...(resumen.saldo !== sugerido ? [{ valor: 'saldo' as const, nombre: `Todo el saldo: ${formatCOP(resumen.saldo)}` }] : []),
    { valor: 'otro', nombre: 'Otro valor (abono)' },
  ];

  const siguiente = async () => {
    if (valor <= 0 || valor > resumen.saldo) {
      haptica.error();
      setError(valor <= 0 ? 'Escribe cuánto te pagó.' : `No puede ser mayor que el saldo: ${formatCOP(resumen.saldo)}.`);
      return;
    }
    if (paso === 0) {
      setPaso(1);
      return;
    }
    alGuardar(true);
    try {
      const id = await ejecutar(() => registrarPago({ prestamoId: resumen.prestamo.id, valor, fecha, nota: nota.trim() || estadoPago.nota }));
      haptica.exito();
      router.replace(`/pago/${id}`);
      mostrar('Pago registrado', async () => {
        await ejecutar(() => borrar('pagos', id));
      });
    } catch (e) {
      alGuardar(false);
      throw e;
    }
  };

  const atras = useCallback(() => setPaso(0), []);

  return (
    <Asistente
      titulo="Registrar pago"
      paso={paso}
      totalPasos={2}
      pregunta={paso === 0 ? `¿Cuánto te pagó ${nombre}?` : 'Confirma el pago'}
      textoSiguiente={paso === 1 ? 'Confirmar pago' : undefined}
      iconoSiguiente={paso === 1 ? 'checkmark' : undefined}
      onSiguiente={siguiente}
      onAtras={atras}
    >
      {paso === 0 ? (
        <>
          <Opciones
            valor={tipo}
            onChange={(t) => {
              setTipo(t);
              setError('');
            }}
            opciones={opciones}
          />
          {tipo === 'otro' ? (
            <CampoDinero
              autoFocus
              etiqueta="Valor recibido"
              valor={otro}
              onChange={(v) => {
                setOtro(v);
                setError('');
              }}
              error={error}
            />
          ) : error ? <Texto>{error}</Texto> : null}
        </>
      ) : (
        <>
          <Aviso tono={estadoPago.tono} icono={estadoPago.icono} texto={estadoPago.texto} />
          <Tarjeta>
            <Dato etiqueta="Valor recibido" valor={formatCOP(valor)} fuerte />
            <Dato etiqueta="Saldo antes" valor={formatCOP(resumen.saldo)} />
            <Dato etiqueta="Saldo después" valor={formatCOP(Math.max(resumen.saldo - valor, 0))} fuerte />
          </Tarjeta>
          <SelectorFecha etiqueta="Fecha del pago" valor={fecha} onChange={setFecha} maximo={hoy} />
          <Campo etiqueta="Nota" opcional placeholder={estadoPago.nota} value={nota} onChangeText={setNota} maxLength={200} />
        </>
      )}
    </Asistente>
  );
}
