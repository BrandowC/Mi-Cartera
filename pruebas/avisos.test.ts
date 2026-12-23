/** Pruebas de los avisos de cobro del día. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAS_PROGRAMADOS, planDeAvisos } from '../src/utils/avisos';
import { resumirFondo } from '../src/utils/fondos';
import { calcularCuotas, resumirPrestamo } from '../src/utils/prestamos';
import type { Cuota, Pago, Prestamo } from '../src/utils/tipos';

// Cuotas: 16 y 31 de diciembre, 15 y 30 de enero. Solo se programan 30 días hacia adelante.
const entrada = { monto: 1_000_000, interes: 8, frecuencia: 'quincenal' as const, forma: 'cuota' as const, numCuotas: 4, fechaInicio: '2026-12-01' };
const calculo = calcularCuotas(entrada);
const prestamo: Prestamo = { ...entrada, id: 'p1', clienteId: 'c1', interesTotal: calculo.interesTotal, total: calculo.total, creado: '' };
const cuotas: Cuota[] = calculo.cuotas.map((c) => ({ ...c, id: `q${c.numero}`, prestamoId: 'p1' }));
const pago = (valor: number): Pago => ({ id: 'g', prestamoId: 'p1', valor, fecha: '2026-12-02', nota: '', tipo: 'abono', creado: '' });
const resumen = (hoy: string, pagos: Pago[] = []) => resumirPrestamo(prestamo, cuotas, pagos, hoy);
const fechasDeAviso = (hoy: string, pagos: Pago[] = [], ahora = new Date(2026, 11, 2, 6, 0), hora = 8) =>
  planDeAvisos([resumen(hoy, pagos)], hoy, ahora, hora).map((a) => `${a.cuando.getMonth() + 1}/${a.cuando.getDate()} ${a.cuando.getHours()}h`);

test('solo avisa los días en que vence una cuota', () => {
  assert.deepEqual(fechasDeAviso('2026-12-02'), ['12/16 8h', '12/31 8h']);
  // Pasados los 30 días, las cuotas de enero entran a medida que se acercan.
  assert.deepEqual(fechasDeAviso('2026-12-20', [], new Date(2026, 11, 20, 6)), ['12/31 8h', '1/15 8h']);
});

test('el aviso dice cuántos cobros y de cuánto, y no inventa días sin cobros', () => {
  const avisos = planDeAvisos([resumen('2026-12-02')], '2026-12-02', new Date(2026, 11, 2, 6), 8);
  assert.equal(avisos[0].titulo, 'Cobros de hoy');
  assert.equal(avisos[0].cuerpo, 'Tienes 1 cobro por $290.000.');
  assert.ok(!avisos.some((a) => a.cuando.getDate() === 3));
});

test('si la hora de hoy ya pasó, no avisa hoy', () => {
  const hoy = '2026-12-16';
  assert.deepEqual(fechasDeAviso(hoy, [], new Date(2026, 11, 16, 9, 0)), ['12/31 8h']);
  assert.deepEqual(fechasDeAviso(hoy, [], new Date(2026, 11, 16, 7, 0))[0], '12/16 8h');
});

test('una cuota ya cobrada no avisa', () => {
  assert.deepEqual(fechasDeAviso('2026-12-02', [pago(290_000)]), ['12/31 8h']);
});

test('menciona lo atrasado', () => {
  const avisos = planDeAvisos([resumen('2026-12-20')], '2026-12-20', new Date(2026, 11, 20, 6), 8);
  assert.equal(avisos[0].cuerpo, 'Tienes 1 cobro por $290.000. Además hay $290.000 atrasados.');
});

test('sin cobros no hay avisos y nunca pasa del límite de días', () => {
  assert.deepEqual(planDeAvisos([], '2026-12-02', new Date(2026, 11, 2), 8), []);
  const lejos = planDeAvisos([resumen('2026-12-02')], '2026-12-02', new Date(2026, 11, 2, 6), 8);
  assert.ok(lejos.every((a) => a.cuando.getTime() < new Date(2026, 11, 2 + DIAS_PROGRAMADOS).getTime()));
});

test('cada préstamo avisa a su hora y los prestamistas también tienen aviso', () => {
  const conHora = resumirPrestamo({ ...prestamo, horaCobro: '07:30' }, cuotas, [], '2026-12-02');
  const fondo = resumirFondo({ id: 'f1', nombre: 'Ana', telefono: '', monto: 1_000_000, interes: 3, fecha: '2026-11-10', notas: '', creado: '' }, [], '2026-12-02');
  const avisos = planDeAvisos([conHora], '2026-12-02', new Date(2026, 11, 2, 6), 8, [fondo]);
  assert.deepEqual(
    avisos.map((a) => `${a.cuando.getMonth() + 1}/${a.cuando.getDate()} ${a.cuando.getHours()}:${a.cuando.getMinutes()} ${a.titulo}`),
    ['12/10 8:0 Hoy te toca pagar', '12/16 7:30 Cobro de las 7:30 a. m.', '12/31 7:30 Cobro de las 7:30 a. m.'],
  );
});

test('quien ya pagó hoy queda al día y no "por vencer"', () => {
  const r = resumen('2026-12-16', [{ ...pago(290_000), fecha: '2026-12-16' }]);
  assert.equal(r.estado, 'aldia');
  assert.equal(r.pagoHoy, true);
});

