/** Pruebas de las cuentas de la app. Se corren con: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCOP, formatCedula, parseDinero, parsePorcentaje } from '../src/utils/formato';
import { sumarMeses } from '../src/utils/fechas';
import { resumirFondo } from '../src/utils/fondos';
import { LISTA_FRECUENCIAS, calcularCuotas, interesIncluido, resumirPrestamo, type EntradaCalculo } from '../src/utils/prestamos';
import type { Cuota, Pago, Prestamo } from '../src/utils/tipos';

const base: EntradaCalculo = { monto: 1_000_000, interes: 8, frecuencia: 'quincenal', forma: 'cuota', numCuotas: 4, fechaInicio: '2026-11-30' };

function armar(entrada: EntradaCalculo, id = 'p1') {
  const c = calcularCuotas(entrada);
  const prestamo: Prestamo = { ...entrada, id, clienteId: 'c1', interesTotal: c.interesTotal, total: c.total, creado: '' };
  const cuotas: Cuota[] = c.cuotas.map((x) => ({ ...x, id: `${id}-${x.numero}`, prestamoId: id }));
  return { prestamo, cuotas };
}

const pago = (valor: number, fecha: string, prestamoId = 'p1', tipo: Pago['tipo'] = 'abono'): Pago =>
  ({ id: `${fecha}-${valor}`, prestamoId, valor, fecha, nota: '', tipo, creado: fecha });

const suma = (n: number[]) => n.reduce((a, b) => a + b, 0);

test('formato de pesos, cédula y porcentaje', () => {
  assert.equal(formatCOP(3_000_000), '$3.000.000');
  assert.equal(formatCOP(50_000), '$50.000');
  assert.equal(formatCOP(0), '$0');
  assert.equal(formatCOP(-1500), '-$1.500');
  assert.equal(formatCedula('1234567890'), '1.234.567.890');
  assert.equal(parseDinero('$ 3.000.000'), 3_000_000);
  assert.equal(parsePorcentaje('2,5'), 2.5);
  assert.ok(Number.isNaN(parsePorcentaje('')));
});

test('ejemplo: 1.000.000 al 8% a 2 meses quincenal', () => {
  const c = calcularCuotas(base);
  assert.equal(c.total, 1_160_000);
  assert.deepEqual(c.cuotas.map((x) => x.valor), [290_000, 290_000, 290_000, 290_000]);
  assert.deepEqual(c.cuotas.map((x) => x.fecha), ['2026-12-15', '2026-12-30', '2027-01-14', '2027-01-29']);
});

test('ejemplo de renovación: 3.000.000 al 8%', () => {
  const c = calcularCuotas({ ...base, monto: 3_000_000 });
  assert.equal(c.total, 3_480_000);
  assert.equal(c.valorCuota, 870_000);
});

test('cada 5 días: el residuo queda en la última cuota', () => {
  const c = calcularCuotas({ ...base, frecuencia: 'cada5', numCuotas: 12 });
  assert.equal(c.total, 1_160_000);
  assert.equal(c.valorCuota, 96_700);
  assert.equal(c.valorUltima, 96_300);
});

test('solo interés: el capital va en la última cuota', () => {
  const c = calcularCuotas({ ...base, forma: 'interes' });
  assert.deepEqual(c.cuotas.map((x) => x.valor), [40_000, 40_000, 40_000, 1_040_000]);
});

test('las cuotas y los intereses siempre suman exacto y nunca son negativos', () => {
  for (const monto of [1000, 1001, 7777, 100_000, 1_450_000, 99_999_999]) {
    for (const interes of [0, 0.5, 2.37, 10]) {
      for (const numCuotas of [1, 2, 3, 7, 30, 365, 730]) {
        for (const frecuencia of LISTA_FRECUENCIAS) {
          for (const forma of ['cuota', 'interes'] as const) {
            const c = calcularCuotas({ ...base, monto, interes, numCuotas, frecuencia, forma });
            const caso = JSON.stringify({ monto, interes, numCuotas, frecuencia, forma });
            assert.equal(suma(c.cuotas.map((x) => x.valor)), c.total, caso);
            assert.equal(suma(c.cuotas.map((x) => x.interes)), c.interesTotal, caso);
            assert.ok(c.cuotas.every((x) => x.valor >= 0 && x.interes >= 0 && x.interes <= x.valor + 1), caso);
          }
        }
      }
    }
  }
});

test('cuota mensual desde fin de mes', () => {
  assert.equal(sumarMeses('2027-01-31', 1), '2027-02-28');
  assert.equal(sumarMeses('2027-01-31', 2), '2027-03-31');
});

test('abono parcial, mora y días de atraso', () => {
  const { prestamo, cuotas } = armar(base);
  const r = resumirPrestamo(prestamo, cuotas, [pago(300_000, '2026-12-15')], '2027-01-02');
  assert.equal(r.saldo, 860_000);
  assert.equal(r.estado, 'mora');
  assert.equal(r.cuotas[0].estado, 'pagada');
  assert.equal(r.cuotas[1].falta, 280_000);
  assert.equal(r.diasAtraso, 3);
  assert.equal(r.vencido, 280_000);
});

test('estados al día, por vencer, pagado y renovado', () => {
  const { prestamo, cuotas } = armar(base);
  assert.equal(resumirPrestamo(prestamo, cuotas, [], '2026-12-01').estado, 'aldia');
  assert.equal(resumirPrestamo(prestamo, cuotas, [], '2026-12-14').estado, 'porvencer');
  assert.equal(resumirPrestamo(prestamo, cuotas, [], '2026-12-15').paraHoy, 290_000);
  assert.equal(resumirPrestamo(prestamo, cuotas, [pago(1_160_000, '2026-12-01')], '2027-03-01').estado, 'pagado');
  const renovado = [pago(870_000, '2026-12-01'), pago(290_000, '2026-12-02', 'p1', 'renovacion')];
  assert.equal(resumirPrestamo(prestamo, cuotas, renovado, '2026-12-03').estado, 'renovado');
  assert.ok(resumirPrestamo(prestamo, cuotas, [pago(870_000, '2026-12-01')], '2026-12-03').casiPagado);
});

test('el interés cobrado llega al total al pagar todo', () => {
  const { cuotas } = armar(base);
  assert.equal(interesIncluido(cuotas, 290_000), 40_000);
  assert.equal(interesIncluido(cuotas, 1_160_000), 160_000);
});

test('plata que me prestaron: 1.000.000 al 3%', () => {
  const fondo = { id: 'f', nombre: 'Primo', telefono: '', monto: 1_000_000, interes: 3, fecha: '2026-09-30', notas: '', creado: '' };
  const r = resumirFondo(fondo, [{ id: '1', fondoId: 'f', valor: 30_000, fecha: '2026-10-30', tipo: 'interes', creado: '' }], '2026-11-30');
  assert.equal(r.interesMensual, 30_000);
  assert.equal(r.interesCausado, 60_000);
  assert.equal(r.interesPendiente, 30_000);
  assert.equal(r.proximaFecha, '2026-12-30');
});

test('los domingos no se cobra', () => {
  // 2026-12-24 es jueves: el domingo 27 se salta.
  const diario = calcularCuotas({ ...base, frecuencia: 'diario', numCuotas: 26, fechaInicio: '2026-12-24' });
  assert.equal(diario.meses, 1);
  assert.deepEqual(diario.cuotas.slice(0, 3).map((x) => x.fecha), ['2026-12-25', '2026-12-26', '2026-12-28']);
  // Semanal entregado un domingo: se cobra cada lunes, sin correrse más.
  const semanal = calcularCuotas({ ...base, frecuencia: 'semanal', fechaInicio: '2026-12-20' });
  assert.deepEqual(semanal.cuotas.map((x) => x.fecha), ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18']);
  for (const frecuencia of LISTA_FRECUENCIAS) {
    const c = calcularCuotas({ ...base, frecuencia, numCuotas: 60 });
    assert.ok(c.cuotas.every((x) => new Date(x.fecha + 'T12:00:00').getDay() !== 0), frecuencia);
    assert.equal(new Set(c.cuotas.map((x) => x.fecha)).size, 60, frecuencia);
  }
});

test('préstamo que ya venía: la cuota pactada manda', () => {
  const c = calcularCuotas({ monto: 500000, interes: 0, frecuencia: 'semanal', forma: 'cuota', numCuotas: 4, fechaInicio: '2026-12-07', cuotaPactada: 150000 });
  assert.deepEqual(c.cuotas.map((q) => q.valor), [150000, 150000, 150000, 150000]);
  assert.equal(c.total, 600000);
  assert.equal(c.interesTotal, 100000);
  assert.equal(c.interes, 20);
  assert.equal(c.cuotas.reduce((s, q) => s + q.interes, 0), 100000);
});
