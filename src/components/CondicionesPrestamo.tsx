/** Campos de condiciones que comparten el préstamo nuevo y la renovación. */
import { formatCOP, formatPorcentaje, parsePorcentaje, plural } from '@/utils/formato';
import { FORMAS, FRECUENCIAS, LISTA_FRECUENCIAS, MAX_CUOTAS, TASA_REFERENCIA, calcularCuotas, type Calculo } from '@/utils/prestamos';
import type { FormaCobro, Frecuencia } from '@/utils/tipos';
import { Aviso, Dato } from './Basicos';
import { CampoDinero, CampoPorcentaje } from './Campos';
import { Chips, Contador, Opciones } from './Opciones';
import { SelectorFecha } from './SelectorFecha';
import { Tarjeta } from './Tarjeta';

export interface Condiciones {
  monto: number;
  interes: string;
  frecuencia: Frecuencia;
  forma: FormaCobro;
  numCuotas: number;
  fechaInicio: string;
}

export type ErroresCondiciones = Partial<Record<keyof Condiciones, string>>;

export function entradaDe(c: Condiciones) {
  return { ...c, interes: parsePorcentaje(c.interes) || 0 };
}

export const calculoDe = (c: Condiciones): Calculo => calcularCuotas(entradaDe(c));

export function validarMontoInteres(c: Condiciones): ErroresCondiciones {
  const errores: ErroresCondiciones = {};
  const interes = parsePorcentaje(c.interes);
  if (c.monto < 1000) errores.monto = 'Escribe cuánto vas a prestar (mínimo $1.000).';
  if (Number.isNaN(interes)) errores.interes = 'Escribe el porcentaje de interés. Puede ser 0.';
  else if (interes > 100) errores.interes = 'El interés no puede pasar de 100% al mes.';
  return errores;
}

export function validarCuotas(c: Condiciones): ErroresCondiciones {
  return c.numCuotas >= 1 && c.numCuotas <= MAX_CUOTAS
    ? {}
    : { numCuotas: `Escribe un número de cuotas entre 1 y ${MAX_CUOTAS}.` };
}

type Cambiar = (cambios: Partial<Condiciones>) => void;

export function PasoMonto({ valores, cambiar, errores }: { valores: Condiciones; cambiar: Cambiar; errores: ErroresCondiciones }) {
  return (
    <>
      <CampoDinero etiqueta="¿Cuánto vas a prestar?" valor={valores.monto} onChange={(monto) => cambiar({ monto })} error={errores.monto} />
      <CampoPorcentaje etiqueta="Interés mensual" valor={valores.interes} onChange={(interes) => cambiar({ interes })} error={errores.interes} />
      {parsePorcentaje(valores.interes) > TASA_REFERENCIA ? (
        <Aviso
          tono="amarillo"
          icono="warning"
          texto={`Este interés supera el ${formatPorcentaje(TASA_REFERENCIA)} mensual de referencia de usura. Cobrar por encima del máximo legal es delito: consulta la tasa vigente de la Superfinanciera.`}
        />
      ) : null}
      <Opciones
        etiqueta="¿Cada cuánto vas a cobrar?"
        valor={valores.frecuencia}
        onChange={(frecuencia) => cambiar({ frecuencia })}
        opciones={LISTA_FRECUENCIAS.map((f) => ({ valor: f, nombre: FRECUENCIAS[f].nombre, detalle: FRECUENCIAS[f].detalle }))}
      />
    </>
  );
}

export function PasoCuotas({ valores, cambiar, errores }: { valores: Condiciones; cambiar: Cambiar; errores: ErroresCondiciones }) {
  const calculo = calculoDe(valores);
  const porMes = FRECUENCIAS[valores.frecuencia].porMes;
  return (
    <>
      <Contador etiqueta="Número de cuotas" valor={valores.numCuotas} max={MAX_CUOTAS} onChange={(numCuotas) => cambiar({ numCuotas })} error={errores.numCuotas} />
      <Chips
        valor={String(valores.numCuotas)}
        onChange={(v) => cambiar({ numCuotas: Number(v) })}
        opciones={[1, 2, 3, 6].map((m) => ({ valor: String(m * porMes), nombre: plural(m, 'mes', 'meses') }))}
      />
      <Opciones
        etiqueta="Forma de cobro"
        valor={valores.forma}
        onChange={(forma) => cambiar({ forma })}
        opciones={(Object.keys(FORMAS) as FormaCobro[]).map((f) => ({ valor: f, nombre: FORMAS[f].nombre, detalle: FORMAS[f].detalle }))}
      />
      <SelectorFecha etiqueta="Fecha en que entregas la plata" valor={valores.fechaInicio} onChange={(fechaInicio) => cambiar({ fechaInicio })} />
      {valores.numCuotas > 0 ? (
        <Tarjeta>
          <Dato etiqueta="Valor de cada cuota" valor={formatCOP(calculo.valorCuota)} fuerte />
          {calculo.valorUltima !== calculo.valorCuota ? <Dato etiqueta="Última cuota" valor={formatCOP(calculo.valorUltima)} /> : null}
          <Dato etiqueta="Interés total" valor={formatCOP(calculo.interesTotal)} />
          <Dato etiqueta="Total a pagar" valor={formatCOP(calculo.total)} fuerte />
        </Tarjeta>
      ) : null}
    </>
  );
}

export function datosDeResumen(c: Condiciones, calculo: Calculo): [string, string][] {
  const cuotas = calculo.cuotas.length;
  const valores = cuotas === 1 || calculo.valorCuota === calculo.valorUltima
    ? `${cuotas} de ${formatCOP(calculo.valorCuota)}`
    : `${cuotas - 1} de ${formatCOP(calculo.valorCuota)} y la última de ${formatCOP(calculo.valorUltima)}`;
  return [
    ['Interés mensual', formatPorcentaje(parsePorcentaje(c.interes) || 0)],
    ['Interés total', formatCOP(calculo.interesTotal)],
    ['Frecuencia', FRECUENCIAS[c.frecuencia].nombre],
    ['Forma de cobro', FORMAS[c.forma].nombre],
    ['Cuotas', valores],
  ];
}
