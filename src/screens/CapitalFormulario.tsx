import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Asistente } from '@/components/Asistente';
import { Dato } from '@/components/Basicos';
import { Campo, CampoCelular, CampoDinero, CampoPorcentaje } from '@/components/Campos';
import { volver } from '@/components/Pantalla';
import { SelectorFecha } from '@/components/SelectorFecha';
import { Tarjeta } from '@/components/Tarjeta';
import { guardarFondo } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useStore } from '@/hooks/useStore';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, formatPorcentaje, parsePorcentaje } from '@/utils/formato';
import { haptica } from '@/utils/haptica';

const PREGUNTAS = ['¿Quién te prestó?', '¿Cuánto y a qué interés?', 'Revisa y guarda'];

export default function CapitalFormulario() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existente = useStore((s) => s.fondos.find((f) => f.id === id));
  const hoy = useStore((s) => s.hoy);
  const ejecutar = useStore((s) => s.ejecutar);
  const mostrar = useAviso((s) => s.mostrar);

  const [paso, setPaso] = useState(0);
  const [nombre, setNombre] = useState(existente?.nombre ?? '');
  const [telefono, setTelefono] = useState(existente?.telefono ?? '');
  const [monto, setMonto] = useState(existente?.monto ?? 0);
  const [interes, setInteres] = useState(existente ? String(existente.interes).replace('.', ',') : '');
  const [fecha, setFecha] = useState(existente?.fecha ?? hoy);
  const [notas, setNotas] = useState(existente?.notas ?? '');
  const [errores, setErrores] = useState<{ nombre?: string; monto?: string; interes?: string }>({});
  const tasa = parsePorcentaje(interes);

  const siguiente = async () => {
    const e: typeof errores = {};
    if (paso === 0 && nombre.trim().length < 3) e.nombre = 'Escribe el nombre de quien te prestó.';
    if (paso === 1) {
      if (monto < 1000) e.monto = 'Escribe cuánto te prestaron.';
      if (Number.isNaN(tasa) || tasa > 100) e.interes = 'Escribe un porcentaje entre 0 y 100.';
    }
    setErrores(e);
    if (Object.keys(e).length) {
      haptica.error();
      return;
    }
    if (paso < 2) {
      setPaso(paso + 1);
      return;
    }
    await ejecutar(() =>
      guardarFondo({ nombre: nombre.trim(), telefono, monto, interes: tasa, fecha, notas: notas.trim() }, id),
    );
    haptica.exito();
    volver();
    mostrar('Guardado');
  };

  const atras = useCallback(() => setPaso((p) => Math.max(p - 1, 0)), []);

  return (
    <Asistente
      titulo={id ? 'Editar' : 'Me prestaron plata'}
      paso={paso}
      totalPasos={3}
      pregunta={PREGUNTAS[paso]}
      textoSiguiente={paso === 2 ? 'Guardar' : undefined}
      iconoSiguiente={paso === 2 ? 'checkmark' : undefined}
      onSiguiente={siguiente}
      onAtras={atras}
    >
      {paso === 0 ? (
        <>
          <Campo etiqueta="Nombre" autoCapitalize="words" value={nombre} onChangeText={setNombre} error={errores.nombre} maxLength={80} />
          <CampoCelular etiqueta="Celular" opcional valor={telefono} onChange={setTelefono} />
        </>
      ) : null}
      {paso === 1 ? (
        <>
          <CampoDinero etiqueta="¿Cuánto te prestaron?" valor={monto} onChange={setMonto} error={errores.monto} />
          <CampoPorcentaje etiqueta="Interés mensual que pagas" valor={interes} onChange={setInteres} error={errores.interes} />
          <SelectorFecha etiqueta="Fecha en que te prestaron" valor={fecha} onChange={setFecha} maximo={hoy} />
        </>
      ) : null}
      {paso === 2 ? (
        <>
          <Tarjeta>
            <Dato etiqueta="Te prestó" valor={nombre} />
            <Dato etiqueta="Valor" valor={formatCOP(monto)} fuerte />
            <Dato etiqueta="Interés mensual" valor={formatPorcentaje(tasa || 0)} />
            <Dato etiqueta="Pagas cada mes" valor={formatCOP((monto * (tasa || 0)) / 100)} fuerte />
            <Dato etiqueta="Desde" valor={fechaCorta(fecha)} />
          </Tarjeta>
          <Campo etiqueta="Notas" opcional multiline value={notas} onChangeText={setNotas} maxLength={500} />
        </>
      ) : null}
    </Asistente>
  );
}
