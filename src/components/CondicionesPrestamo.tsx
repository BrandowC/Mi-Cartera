/** Campos de condiciones que comparten el préstamo nuevo y la renovación. */
import { formatHora, hoyISO } from '@/utils/fechas';
import { formatCOP, formatPorcentaje, parsePorcentaje, plural } from '@/utils/formato';
import { FORMAS, FRECUENCIAS, LISTA_FRECUENCIAS, MAX_CUOTAS, TASA_REFERENCIA, calcularCuotas, type Calculo } from '@/utils/prestamos';
import type { FormaCobro, Frecuencia } from '@/utils/tipos';
import { Aviso, Dato } from './Basicos';
import { CampoDinero, CampoPorcentaje } from './Campos';
import { Chips, Contador, Opciones } from './Opciones';
import { SelectorFecha } from './SelectorFecha';
import { SelectorHora } from './SelectorHora';
import { Tarjeta } from './Tarjeta';

export interface Condiciones {
  monto: number;
  interes: string;
  frecuencia: Frecuencia;
  forma: FormaCobro;
  numCuotas: number;
  fechaInicio: string;
  /** Préstamo que ya estaba andando antes de anotarlo. */
  yaVenia?: boolean;
  cuotaPactada?: number;
  cuotasPagadas?: number;
  horaCobro?: string;
}

export type ErroresCondiciones = Partial<Record<keyof Condiciones, string>>;

export function entradaDe(c: Condiciones) {
  return {
    ...c,
    interes: parsePorcentaje(c.interes) || 0,
    cuotaPactada: c.yaVenia ? c.cuotaPactada : undefined,
    cuotasPagadas: c.yaVenia ? Math.min(c.cuotasPagadas ?? 0, c.numCuotas - 1) : 0,
  };
}

export const calculoDe = (c: Condiciones): Calculo => calcularCuotas(entradaDe(c));

export function validarMontoInteres(c: Condiciones): ErroresCondiciones {
  const errores: ErroresCondiciones = {};
  const interes = parsePorcentaje(c.interes);
  if (c.monto < 1000) errores.monto = 'Escribe cuánto vas a prestar (mínimo $1.000).';
  // Si el préstamo ya venía, el interés puede salir del valor de la cuota.
  if (c.yaVenia && !c.interes.trim()) return errores;
  if (Number.isNaN(interes)) errores.interes = 'Escribe el porcentaje de interés. Puede ser 0.';
  else if (interes > 100) errores.interes = 'El interés no puede pasar de 100% al mes.';
  return errores;
}

export function validarCuotas(c: Condiciones): ErroresCondiciones {
  if (!(c.numCuotas >= 1 && c.numCuotas <= MAX_CUOTAS)) return { numCuotas: `Escribe un número de cuotas entre 1 y ${MAX_CUOTAS}.` };
  if (!c.yaVenia) return {};
  const pactada = c.forma === 'cuota' ? c.cuotaPactada ?? 0 : 0;
  if (!pactada && !c.interes.trim()) {
    return c.forma === 'cuota'
      ? { cuotaPactada: 'Escribe el valor de cada cuota, o devuélvete y pon el interés.' }
      : { forma: 'Para cobrar solo interés, devuélvete y escribe el porcentaje.' };
  }
  if (pactada && pactada * c.numCuotas < c.monto) {
    return { cuotaPactada: `${c.numCuotas} cuotas de ${formatCOP(pactada)} no alcanzan a devolver ${formatCOP(c.monto)}.` };
  }
  if ((c.cuotasPagadas ?? 0) >= c.numCuotas) return { cuotasPagadas: 'Debe quedar al menos una cuota por pagar.' };
  return {};
}

type Cambiar = (cambios: Partial<Condiciones>) => void;

export function PasoMonto({ valores, cambiar, errores, permitirExistente }: {
  valores: Condiciones;
  cambiar: Cambiar;
  errores: ErroresCondiciones;
  permitirExistente?: boolean;
}) {
  return (
    <>
      {permitirExistente ? (
        <Opciones
          etiqueta="¿Qué préstamo vas a anotar?"
          valor={valores.yaVenia ? 'andando' : 'nuevo'}
          onChange={(v) => cambiar({ yaVenia: v === 'andando' })}
          opciones={[
            { valor: 'nuevo', nombre: 'Uno nuevo', detalle: 'Vas a entregar la plata' },
            { valor: 'andando', nombre: 'Uno que ya venía', detalle: 'Ya entregaste la plata y quizá ya te pagaron cuotas' },
          ]}
        />
      ) : null}
      <CampoDinero etiqueta={valores.yaVenia ? '¿Cuánto le prestaste?' : '¿Cuánto vas a prestar?'} valor={valores.monto} onChange={(monto) => cambiar({ monto })} error={errores.monto} />
      <CampoPorcentaje
        etiqueta="Interés mensual"
        ayuda={valores.yaVenia ? 'Si sabes el valor de la cuota, déjalo vacío.' : undefined}
        valor={valores.interes}
        onChange={(interes) => cambiar({ interes })}
        error={errores.interes}
      />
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
      <Contador etiqueta={valores.yaVenia ? 'Cuotas en total (pagadas y por pagar)' : 'Número de cuotas'} valor={valores.numCuotas} max={MAX_CUOTAS} onChange={(numCuotas) => cambiar({ numCuotas })} error={errores.numCuotas} />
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
      {errores.forma ? <Aviso tono="rojo" icono="alert-circle" texto={errores.forma} /> : null}
      <SelectorFecha
        etiqueta={valores.yaVenia ? 'Fecha en que entregaste la plata' : 'Fecha en que entregas la plata'}
        valor={valores.fechaInicio}
        maximo={valores.yaVenia ? hoyISO() : undefined}
        onChange={(fechaInicio) => cambiar({ fechaInicio })}
      />
      {valores.yaVenia ? (
        <>
          {valores.forma === 'cuota' ? (
            <CampoDinero
              etiqueta="Valor de cada cuota"
              ayuda="Déjalo vacío para calcularlo con el interés."
              valor={valores.cuotaPactada ?? 0}
              onChange={(cuotaPactada) => cambiar({ cuotaPactada })}
              error={errores.cuotaPactada}
            />
          ) : null}
          <Contador
            etiqueta="Cuotas que ya te pagó"
            min={0}
            max={Math.max(valores.numCuotas - 1, 0)}
            valor={valores.cuotasPagadas ?? 0}
            onChange={(cuotasPagadas) => cambiar({ cuotasPagadas })}
            error={errores.cuotasPagadas}
          />
        </>
      ) : null}
      <SelectorHora valor={valores.horaCobro ?? ''} onChange={(horaCobro) => cambiar({ horaCobro })} />
      {valores.numCuotas > 0 ? (
        <Tarjeta>
          <Dato etiqueta="Valor de cada cuota" valor={formatCOP(calculo.valorCuota)} fuerte />
          {calculo.valorUltima !== calculo.valorCuota ? <Dato etiqueta="Última cuota" valor={formatCOP(calculo.valorUltima)} /> : null}
          <Dato etiqueta="Interés total" valor={formatCOP(calculo.interesTotal)} />
          <Dato etiqueta="Total a pagar" valor={formatCOP(calculo.total)} fuerte />
          {valores.yaVenia ? (
            <>
              <Dato etiqueta="Interés mensual" valor={formatPorcentaje(calculo.interes)} />
              <Dato etiqueta="Todavía te debe" valor={formatCOP(saldoDe(valores, calculo))} fuerte />
            </>
          ) : null}
        </Tarjeta>
      ) : null}
    </>
  );
}

/** Lo que falta por cobrar después de las cuotas ya pagadas. */
export function saldoDe(c: Condiciones, calculo: Calculo): number {
  return calculo.cuotas.slice(entradaDe(c).cuotasPagadas).reduce((s, q) => s + q.valor, 0);
}

export function datosDeResumen(c: Condiciones, calculo: Calculo): [string, string][] {
  const cuotas = calculo.cuotas.length;
  const valores = cuotas === 1 || calculo.valorCuota === calculo.valorUltima
    ? `${cuotas} de ${formatCOP(calculo.valorCuota)}`
    : `${cuotas - 1} de ${formatCOP(calculo.valorCuota)} y la última de ${formatCOP(calculo.valorUltima)}`;
  return [
    ['Interés mensual', formatPorcentaje(calculo.interes)],
    ['Interés total', formatCOP(calculo.interesTotal)],
    ['Frecuencia', FRECUENCIAS[c.frecuencia].nombre],
    ['Forma de cobro', FORMAS[c.forma].nombre],
    ['Cuotas', valores],
    ['Hora de cobro', c.horaCobro ? formatHora(c.horaCobro) : 'La general de los avisos'],
  ];
}
