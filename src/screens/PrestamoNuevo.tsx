import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Asistente } from '@/components/Asistente';
import { Avatar, Aviso, Buscador, Dato } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import {
  PasoCuotas, PasoMonto, calculoDe, datosDeResumen, entradaDe, validarCuotas, validarMontoInteres, saldoDe,
  type Condiciones, type ErroresCondiciones,
} from '@/components/CondicionesPrestamo';
import { EstadoVacio } from '@/components/EstadoVacio';
import { TablaCuotas } from '@/components/TablaCuotas';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { crearPrestamo } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useSeleccion } from '@/hooks/useSeleccion';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { espacio, SOBRE_CORAL } from '@/theme/theme';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, formatCedula, normalizar, soloDigitos } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import { FRECUENCIAS } from '@/utils/prestamos';

const PREGUNTAS = ['¿A quién le prestas?', '¿Cuánto y a qué interés?', '¿En cuántas cuotas?', 'Revisa antes de confirmar'];

export default function PrestamoNuevo() {
  const c = useTema();
  const parametros = useLocalSearchParams<{ clienteId?: string }>();
  const clientes = useStore((s) => s.clientes);
  const ejecutar = useStore((s) => s.ejecutar);
  const mostrar = useAviso((s) => s.mostrar);

  const [clienteId, setClienteId] = useState(parametros.clienteId ?? '');
  const [paso, setPaso] = useState(parametros.clienteId ? 1 : 0);
  const [busqueda, setBusqueda] = useState('');
  const [errorCliente, setErrorCliente] = useState('');
  const [errores, setErrores] = useState<ErroresCondiciones>({});
  const [valores, setValores] = useState<Condiciones>(() => {
    return {
      monto: 0,
      interes: '',
      frecuencia: 'quincenal',
      forma: 'cuota',
      numCuotas: FRECUENCIAS.quincenal.porMes * 2,
      fechaInicio: useStore.getState().hoy,
    };
  });

  // Al volver de crear un cliente, queda elegido y se pasa al siguiente paso.
  useEffect(
    () =>
      useSeleccion.subscribe(({ clienteNuevo, elegir }) => {
        if (!clienteNuevo) return;
        setClienteId(clienteNuevo);
        setPaso(1);
        elegir('');
      }),
    [],
  );

  const cambiar = (cambios: Partial<Condiciones>) => {
    setValores((v) => {
      const nuevo = { ...v, ...cambios };
      // Al cambiar la frecuencia se conserva el plazo en meses.
      if (cambios.frecuencia && cambios.frecuencia !== v.frecuencia) {
        const meses = v.numCuotas / FRECUENCIAS[v.frecuencia].porMes;
        nuevo.numCuotas = Math.max(Math.round(meses * FRECUENCIAS[cambios.frecuencia].porMes), 1);
      }
      return nuevo;
    });
    setErrores({});
  };

  const cliente = clientes.find((x) => x.id === clienteId);
  const calculo = calculoDe(valores);
  const texto = normalizar(busqueda.trim());
  const digitos = soloDigitos(busqueda);
  const lista = clientes.filter((x) => !texto || normalizar(x.nombre).includes(texto) || (digitos !== '' && x.cedula.includes(digitos)));

  const siguiente = async () => {
    if (paso === 0) {
      if (!cliente) {
        haptica.error();
        setErrorCliente('Toca un cliente de la lista o crea uno nuevo.');
        return;
      }
      setPaso(1);
      return;
    }
    if (paso === 1 || paso === 2) {
      const e = paso === 1 ? validarMontoInteres(valores) : validarCuotas(valores);
      setErrores(e);
      if (Object.keys(e).length) haptica.error();
      else setPaso(paso + 1);
      return;
    }
    if (!cliente) throw new Error('El cliente ya no existe.');
    const id = await ejecutar(() => crearPrestamo({ ...entradaDe(valores), clienteId: cliente.id }));
    haptica.exito();
    router.replace(`/prestamo/${id}`);
    mostrar('Préstamo creado');
  };

  const atras = useCallback(() => setPaso((p) => Math.max(p - 1, 0)), []);

  return (
    <Asistente
      titulo="Nuevo préstamo"
      paso={paso}
      totalPasos={4}
      pregunta={PREGUNTAS[paso]}
      explicacion={paso > 0 && cliente ? `Préstamo para ${cliente.nombre}` : undefined}
      textoSiguiente={paso === 3 ? 'Confirmar préstamo' : undefined}
      iconoSiguiente={paso === 3 ? 'checkmark' : undefined}
      onSiguiente={siguiente}
      onAtras={atras}
    >
      {paso === 0 ? (
        <>
          <Boton variante="secundario" icono="person-add" titulo="Crear cliente nuevo" onPress={() => router.push('/cliente/nuevo?para=prestamo')} />
          {clientes.length ? (
            <Buscador texto="Buscar por nombre o cédula" valor={busqueda} onChange={setBusqueda} />
          ) : (
            <EstadoVacio dibujo="clientes" titulo="Aún no tienes clientes" texto="Crea el primero para continuar." />
          )}
          {errorCliente ? <Aviso tono="rojo" icono="alert-circle" texto={errorCliente} /> : null}
          {lista.slice(0, 30).map((x) => {
            const activo = x.id === clienteId;
            return (
              <Tarjeta
                key={x.id}
                etiqueta={`Elegir a ${x.nombre}`}
                style={activo ? { borderColor: c.acento, borderWidth: 3, backgroundColor: c.suave } : undefined}
                onPress={() => {
                  haptica.toque();
                  setClienteId(x.id);
                  setErrorCliente('');
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
                  <Avatar nombre={x.nombre} foto={x.foto} tamano={46} />
                  <View style={{ flex: 1 }}>
                    <Texto negrita>{x.nombre}</Texto>
                    <Texto tipo="pequena" suave>C.C. {formatCedula(x.cedula)}</Texto>
                  </View>
                  {activo ? <Texto negrita color={c.acento}>Elegido</Texto> : null}
                </View>
              </Tarjeta>
            );
          })}
          {lista.length > 30 ? <Texto suave centrado>Usa el buscador para ver más clientes.</Texto> : null}
        </>
      ) : null}

      {paso === 1 ? <PasoMonto valores={valores} cambiar={cambiar} errores={errores} permitirExistente /> : null}
      {paso === 2 ? <PasoCuotas valores={valores} cambiar={cambiar} errores={errores} /> : null}

      {paso === 3 ? (
        <>
          <Tarjeta destacada>
            <Texto color={SOBRE_CORAL}>{valores.yaVenia ? 'Entregaste' : 'Vas a entregar'}</Texto>
            <Texto tipo="enorme" negrita color={SOBRE_CORAL}>{formatCOP(valores.monto)}</Texto>
            <Texto color={SOBRE_CORAL}>a {cliente?.nombre} el {fechaCorta(valores.fechaInicio)}</Texto>
          </Tarjeta>
          <Tarjeta>
            {datosDeResumen(valores, calculo).map(([etiqueta, valor]) => <Dato key={etiqueta} etiqueta={etiqueta} valor={valor} />)}
            <Dato etiqueta="Total a pagar" valor={formatCOP(calculo.total)} fuerte />
            {valores.yaVenia ? (
              <>
                <Dato etiqueta="Cuotas ya pagadas" valor={String(entradaDe(valores).cuotasPagadas)} />
                <Dato etiqueta="Todavía te debe" valor={formatCOP(saldoDe(valores, calculo))} fuerte />
              </>
            ) : null}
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
