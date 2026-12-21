/** Pruebas del Excel, la importación y las cifras del inicio. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { hojasDeDatos } from '../src/utils/excel';
import { desdeCsv, desdeFilas, desdeTexto, revisar } from '../src/utils/importar';
import { calcularCuotas, resumirPrestamo } from '../src/utils/prestamos';
import { calcularTablero } from '../src/utils/tablero';
import type { Cliente, Datos, Pago, Prestamo } from '../src/utils/tipos';
import { crearXlsx, leerXlsx, letraColumna, serialDeFecha } from '../src/utils/xlsx';

const cliente = (id: string, nombre: string, cedula: string): Cliente => ({
  id, nombre, cedula, celular: '3001234567', celular2: '', direccion: 'Calle 1 # 2-3', barrio: 'Centro', ciudad: 'Pasto',
  refNombre: '', refTelefono: '', foto: '', notas: 'Cobrar <tarde> & "temprano"', creado: '',
});

const entrada = { monto: 1_000_000, interes: 8, frecuencia: 'quincenal' as const, forma: 'cuota' as const, numCuotas: 4, fechaInicio: '2026-11-01' };
const calculo = calcularCuotas(entrada);
const prestamo: Prestamo = { ...entrada, id: 'p1', clienteId: 'c1', interesTotal: calculo.interesTotal, total: calculo.total, creado: '' };
const pago: Pago = { id: 'g1', prestamoId: 'p1', valor: 290_000, fecha: '2026-11-16', nota: 'Pago completo', tipo: 'abono', creado: '' };
const datos: Datos = {
  clientes: [cliente('c1', 'Carlos Pérez Ñáñez', '1234567890'), cliente('c2', '=Ana Gómez', '52123456')],
  prestamos: [prestamo],
  cuotas: calculo.cuotas.map((c) => ({ ...c, id: `q${c.numero}`, prestamoId: 'p1' })),
  pagos: [pago],
  renovaciones: [],
  fondos: [{ id: 'f1', nombre: 'Primo', telefono: '', monto: 1_000_000, interes: 3, fecha: '2026-10-01', notas: '', creado: '' }],
  pagosFondo: [],
};

test('letras de columna y fechas de Excel', () => {
  assert.deepEqual([0, 25, 26, 27, 701, 702].map(letraColumna), ['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
  assert.equal(serialDeFecha('2026-01-01'), 46023);
});

test('el Excel exportado se puede volver a leer', () => {
  const bytes = crearXlsx(hojasDeDatos(datos, '2026-11-30'));
  if (process.env.GUARDAR_EXCEL) writeFileSync(process.env.GUARDAR_EXCEL, bytes);
  const hojas = leerXlsx(bytes);
  assert.deepEqual(hojas.map((h) => h.nombre), ['Clientes', 'Préstamos', 'Cuotas', 'Pagos', 'Me prestaron']);
  const importados = desdeFilas(hojas[0].filas);
  assert.equal(importados.length, 2);
  assert.deepEqual(importados[0], {
    nombre: 'Carlos Pérez Ñáñez', cedula: '1234567890', celular: '3001234567', celular2: '', direccion: 'Calle 1 # 2-3',
    barrio: 'Centro', ciudad: 'Pasto', notas: 'Cobrar <tarde> & "temprano"',
  });
  assert.equal(importados[1].nombre, '=Ana Gómez');
});

test('lee un Excel con textos compartidos y cédulas como número', () => {
  const bytes = zipSync({
    'xl/workbook.xml': strToU8('<workbook xmlns:r="x"><sheets><sheet name="Hoja1" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Type="w" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/sharedStrings.xml': strToU8('<sst><si><t>Nombre</t></si><si><t>C.C.</t></si><si><t>Teléfono</t></si><si><r><t>Luis </t></r><r><t>Díaz</t></r></si></sst>'),
    'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"><v>1.085123456E9</v></c><c r="C2" s="3"/></row></sheetData></worksheet>'),
  });
  assert.deepEqual(desdeFilas(leerXlsx(bytes)[0].filas).map((c) => [c.nombre, c.cedula, c.celular]), [['Luis Díaz', '1085123456', '']]);
  assert.throws(() => leerXlsx(new Uint8Array([80, 75, 1, 2, 3])), /Excel/);
});

test('CSV con punto y coma y comillas', () => {
  const filas = desdeCsv('﻿Nombre;Cédula;Celular\r\n"Gómez; Ana";52.123.456;+57 300 123 4567\r\n');
  assert.deepEqual(desdeFilas(filas).map((c) => [c.nombre, c.cedula, c.celular]), [['Gómez; Ana', '52123456', '3001234567']]);
});

test('texto de una foto: saca nombre, cédula y celular e ignora la plata', () => {
  const texto = 'NOMBRE      CEDULA      CELULAR\nCarlos Andrés Pérez   1.234.567.890   300 123 4567  $1.000.000 8%\nAna Gómez  CC 52123456  Cel 3109876543\n----\nTotal 2';
  assert.deepEqual(desdeTexto(texto).map((c) => [c.nombre, c.cedula, c.celular]), [
    ['Carlos Andrés Pérez', '1234567890', '3001234567'],
    ['Ana Gómez', '52123456', '3109876543'],
  ]);
});

test('marca repetidos e incompletos antes de importar', () => {
  const base = desdeTexto('Ana Gómez 52123456\nLuis Díaz 3001112233\nAna Gómez 52123456');
  assert.deepEqual(revisar(base, ['1234567890']), [null, 'sin-cedula', 'repetido']);
  assert.deepEqual(revisar(base.slice(0, 1), ['52123456']), ['repetido']);
});

test('cifras del inicio', () => {
  const resumenes = [resumirPrestamo(prestamo, datos.cuotas, datos.pagos, '2026-12-02')];
  const t = calcularTablero(datos, resumenes, '2026-12-02');
  assert.equal(t.porCobrar, 870_000);
  assert.equal(t.ganancia, 40_000);
  assert.equal(t.estados.mora, 1);
  assert.equal(t.agenda[0].tipo, 'atrasado');
  assert.equal(t.agenda[0].valor, 290_000);
  assert.equal(t.semana.length, 7);
  assert.equal(t.meses.at(-2)?.cobrado, 290_000);
  assert.ok(t.salud.every((s) => s.valor >= 0 && s.valor <= 1));
});

test('el inicio vacío no divide por cero', () => {
  const vacio: Datos = { clientes: [], prestamos: [], cuotas: [], pagos: [], renovaciones: [], fondos: [], pagosFondo: [] };
  const t = calcularTablero(vacio, [], '2026-12-02');
  assert.equal(t.mes.avance, 0);
  assert.ok(t.salud.every((s) => s.valor === 0));
});
