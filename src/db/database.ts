/** Base de datos local (funciona sin internet). */
import * as SQLite from 'expo-sqlite';
import { AJUSTES_INICIALES, type Ajustes, type Datos } from '@/utils/tipos';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS clientes (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL, cedula TEXT NOT NULL, celular TEXT NOT NULL,
  celular2 TEXT NOT NULL DEFAULT '', direccion TEXT NOT NULL DEFAULT '', barrio TEXT NOT NULL DEFAULT '',
  ciudad TEXT NOT NULL DEFAULT '', refNombre TEXT NOT NULL DEFAULT '', refTelefono TEXT NOT NULL DEFAULT '',
  foto TEXT NOT NULL DEFAULT '', notas TEXT NOT NULL DEFAULT '', creado TEXT NOT NULL, borrado TEXT
);
CREATE TABLE IF NOT EXISTS prestamos (
  id TEXT PRIMARY KEY, clienteId TEXT NOT NULL, monto INTEGER NOT NULL, interes REAL NOT NULL,
  frecuencia TEXT NOT NULL, forma TEXT NOT NULL, numCuotas INTEGER NOT NULL, fechaInicio TEXT NOT NULL,
  interesTotal INTEGER NOT NULL, total INTEGER NOT NULL, creado TEXT NOT NULL, borrado TEXT,
  horaCobro TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS cuotas (
  id TEXT PRIMARY KEY, prestamoId TEXT NOT NULL, numero INTEGER NOT NULL, fecha TEXT NOT NULL,
  valor INTEGER NOT NULL, interes INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pagos (
  id TEXT PRIMARY KEY, prestamoId TEXT NOT NULL, valor INTEGER NOT NULL, fecha TEXT NOT NULL,
  nota TEXT NOT NULL DEFAULT '', tipo TEXT NOT NULL, creado TEXT NOT NULL, borrado TEXT
);
CREATE TABLE IF NOT EXISTS renovaciones (
  id TEXT PRIMARY KEY, clienteId TEXT NOT NULL, prestamoAnteriorId TEXT NOT NULL, prestamoNuevoId TEXT NOT NULL,
  saldoDescontado INTEGER NOT NULL, efectivoEntregado INTEGER NOT NULL, fecha TEXT NOT NULL, borrado TEXT
);
CREATE TABLE IF NOT EXISTS fondos (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL, telefono TEXT NOT NULL DEFAULT '', monto INTEGER NOT NULL,
  interes REAL NOT NULL, fecha TEXT NOT NULL, notas TEXT NOT NULL DEFAULT '', creado TEXT NOT NULL, borrado TEXT
);
CREATE TABLE IF NOT EXISTS pagosFondo (
  id TEXT PRIMARY KEY, fondoId TEXT NOT NULL, valor INTEGER NOT NULL, fecha TEXT NOT NULL,
  tipo TEXT NOT NULL, creado TEXT NOT NULL, borrado TEXT
);
CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_cuotas ON cuotas (prestamoId);
CREATE INDEX IF NOT EXISTS idx_pagos ON pagos (prestamoId);
`;

export type Tabla = keyof Datos;

/** Columnas de cada tabla: sirven para guardar y para validar las copias de seguridad. */
export const COLUMNAS: Record<Tabla, string[]> = {
  clientes: ['id', 'nombre', 'cedula', 'celular', 'celular2', 'direccion', 'barrio', 'ciudad', 'refNombre', 'refTelefono', 'foto', 'notas', 'creado'],
  prestamos: ['id', 'clienteId', 'monto', 'interes', 'frecuencia', 'forma', 'numCuotas', 'fechaInicio', 'interesTotal', 'total', 'creado', 'horaCobro'],
  cuotas: ['id', 'prestamoId', 'numero', 'fecha', 'valor', 'interes'],
  pagos: ['id', 'prestamoId', 'valor', 'fecha', 'nota', 'tipo', 'creado'],
  renovaciones: ['id', 'clienteId', 'prestamoAnteriorId', 'prestamoNuevoId', 'saldoDescontado', 'efectivoEntregado', 'fecha'],
  fondos: ['id', 'nombre', 'telefono', 'monto', 'interes', 'fecha', 'notas', 'creado'],
  pagosFondo: ['id', 'fondoId', 'valor', 'fecha', 'tipo', 'creado'],
};

export const TABLAS = Object.keys(COLUMNAS) as Tabla[];

let conexion: Promise<SQLite.SQLiteDatabase> | null = null;
let archivo = 'micartera.db';

/** Cambia de base de datos al entrar con otra cuenta. */
export async function usarBase(sufijo: string): Promise<void> {
  const nuevo = `micartera${sufijo}.db`;
  if (nuevo === archivo) return;
  await cola;
  const anterior = conexion;
  conexion = null;
  archivo = nuevo;
  await (await anterior)?.closeAsync();
}

export function db(): Promise<SQLite.SQLiteDatabase> {
  if (!conexion) {
    conexion = (async () => {
      const base = await SQLite.openDatabaseAsync(archivo);
      await base.execAsync('PRAGMA journal_mode = WAL;');
      await base.execAsync(ESQUEMA);
      // Las bases creadas antes no traen la hora de cobro.
      const columnas = await base.getAllAsync<{ name: string }>('PRAGMA table_info(prestamos)', []);
      if (!columnas.some((c) => c.name === 'horaCobro')) {
        await base.execAsync("ALTER TABLE prestamos ADD COLUMN horaCobro TEXT NOT NULL DEFAULT ''");
      }
      return base;
    })().catch((error) => {
      conexion = null;
      throw error;
    });
  }
  return conexion;
}

/** Las escrituras se hacen en fila para que dos transacciones no se crucen. */
let cola: Promise<unknown> = Promise.resolve();

export function transaccion(tarea: (base: SQLite.SQLiteDatabase) => Promise<void>): Promise<void> {
  const siguiente = cola.then(async () => {
    const base = await db();
    await base.withTransactionAsync(() => tarea(base));
  });
  cola = siguiente.catch(() => undefined);
  return siguiente;
}

export async function insertar<T extends object>(base: SQLite.SQLiteDatabase, tabla: Tabla, fila: T): Promise<void> {
  const columnas = COLUMNAS[tabla];
  const valores = columnas.map((c) => (fila as Record<string, string | number>)[c] ?? '');
  await base.runAsync(
    `INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})`,
    valores,
  );
}

export async function leerDatos(): Promise<Datos> {
  await cola;
  const base = await db();
  const leer = <T>(sql: string) => base.getAllAsync<T>(sql, []);
  const activos = (tabla: Tabla) => `SELECT ${COLUMNAS[tabla].join(', ')} FROM ${tabla} WHERE borrado IS NULL`;

  const clientes = await leer<Datos['clientes'][number]>(`${activos('clientes')} ORDER BY nombre COLLATE NOCASE`);
  const vivos = new Set(clientes.map((c) => c.id));
  const prestamos = (await leer<Datos['prestamos'][number]>(`${activos('prestamos')} ORDER BY fechaInicio DESC, creado DESC`))
    .filter((p) => vivos.has(p.clienteId));
  const idsPrestamos = new Set(prestamos.map((p) => p.id));
  const cuotas = (await leer<Datos['cuotas'][number]>(`SELECT ${COLUMNAS.cuotas.join(', ')} FROM cuotas ORDER BY numero`))
    .filter((c) => idsPrestamos.has(c.prestamoId));
  const pagos = (await leer<Datos['pagos'][number]>(`${activos('pagos')} ORDER BY fecha DESC, creado DESC`))
    .filter((p) => idsPrestamos.has(p.prestamoId));
  const renovaciones = (await leer<Datos['renovaciones'][number]>(`${activos('renovaciones')} ORDER BY fecha DESC`))
    .filter((r) => vivos.has(r.clienteId));
  const fondos = await leer<Datos['fondos'][number]>(`${activos('fondos')} ORDER BY fecha DESC`);
  const idsFondos = new Set(fondos.map((f) => f.id));
  const pagosFondo = (await leer<Datos['pagosFondo'][number]>(`${activos('pagosFondo')} ORDER BY fecha DESC, creado DESC`))
    .filter((p) => idsFondos.has(p.fondoId));

  return { clientes, prestamos, cuotas, pagos, renovaciones, fondos, pagosFondo };
}

export async function leerAjustes(): Promise<Ajustes> {
  const base = await db();
  const filas = await base.getAllAsync<{ clave: string; valor: string }>('SELECT clave, valor FROM ajustes', []);
  const ajustes: Record<string, unknown> = { ...AJUSTES_INICIALES };
  for (const { clave, valor } of filas) {
    if (!(clave in AJUSTES_INICIALES)) continue;
    try {
      ajustes[clave] = JSON.parse(valor);
    } catch {
      // Un valor dañado se ignora y queda el inicial.
    }
  }
  return ajustes as unknown as Ajustes;
}

export function escribirAjustes(cambios: Partial<Ajustes>): Promise<void> {
  return transaccion(async (base) => {
    for (const [clave, valor] of Object.entries(cambios)) {
      await base.runAsync('INSERT OR REPLACE INTO ajustes (clave, valor) VALUES (?, ?)', [clave, JSON.stringify(valor)]);
    }
  });
}
