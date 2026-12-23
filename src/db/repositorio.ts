/** Operaciones sobre la base de datos. */
import * as Crypto from 'expo-crypto';
import { hoyISO } from '@/utils/fechas';
import { calcularCuotas, type EntradaCalculo } from '@/utils/prestamos';
import type { Cliente, Fondo, Pago, PagoFondo, Prestamo } from '@/utils/tipos';
import { COLUMNAS, insertar, transaccion } from './database';

export const nuevoId = () => Crypto.randomUUID();
const ahora = () => new Date().toISOString();

export type DatosCliente = Omit<Cliente, 'id' | 'creado'>;
/** `cuotasPagadas`: las que el cliente ya había pagado antes de anotar el préstamo en la app. */
export type DatosPrestamo = EntradaCalculo & { clienteId: string; cuotasPagadas?: number; horaCobro?: string };
export type DatosFondo = Omit<Fondo, 'id' | 'creado'>;

export async function guardarCliente(datos: DatosCliente, id?: string): Promise<string> {
  const clienteId = id ?? nuevoId();
  await transaccion(async (base) => {
    if (id) {
      const columnas = COLUMNAS.clientes.filter((c) => c !== 'id' && c !== 'creado');
      await base.runAsync(
        `UPDATE clientes SET ${columnas.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
        [...columnas.map((c) => datos[c as keyof DatosCliente]), id],
      );
    } else {
      await insertar(base, 'clientes', { ...datos, id: clienteId, creado: ahora() });
    }
  });
  return clienteId;
}

/** Importa varios clientes de una vez. Devuelve la función que deshace. */
export async function crearClientes(
  lista: Pick<DatosCliente, 'nombre' | 'cedula' | 'celular' | 'celular2' | 'direccion' | 'barrio' | 'ciudad' | 'notas'>[],
): Promise<() => Promise<void>> {
  const ids: string[] = [];
  await transaccion(async (base) => {
    for (const cliente of lista) {
      const id = nuevoId();
      ids.push(id);
      await insertar(base, 'clientes', { ...cliente, refNombre: '', refTelefono: '', foto: '', id, creado: ahora() });
    }
  });
  return () =>
    transaccion(async (base) => {
      for (const id of ids) await base.runAsync('UPDATE clientes SET borrado = ? WHERE id = ?', [ahora(), id]);
    });
}

async function insertarPrestamo(base: Parameters<Parameters<typeof transaccion>[0]>[0], datos: DatosPrestamo): Promise<string> {
  const calculo = calcularCuotas(datos);
  const prestamo: Prestamo = {
    id: nuevoId(),
    clienteId: datos.clienteId,
    monto: datos.monto,
    interes: calculo.interes,
    frecuencia: datos.frecuencia,
    forma: datos.forma,
    numCuotas: calculo.cuotas.length,
    fechaInicio: datos.fechaInicio,
    interesTotal: calculo.interesTotal,
    total: calculo.total,
    horaCobro: datos.horaCobro ?? '',
    creado: ahora(),
  };
  await insertar(base, 'prestamos', prestamo);
  for (const cuota of calculo.cuotas) {
    await insertar(base, 'cuotas', { ...cuota, id: nuevoId(), prestamoId: prestamo.id });
  }
  // Lo ya pagado queda con la fecha de cada cuota, para que no cuente como cobro de hoy.
  const hoy = hoyISO();
  for (const cuota of calculo.cuotas.slice(0, datos.cuotasPagadas ?? 0)) {
    await insertar(base, 'pagos', {
      id: nuevoId(),
      prestamoId: prestamo.id,
      valor: cuota.valor,
      fecha: cuota.fecha < hoy ? cuota.fecha : hoy,
      nota: 'Pagado antes de anotarlo en la app',
      tipo: 'abono',
      creado: ahora(),
    });
  }
  return prestamo.id;
}

export async function cambiarHoraCobro(prestamoId: string, horaCobro: string): Promise<void> {
  await transaccion(async (base) => {
    await base.runAsync('UPDATE prestamos SET horaCobro = ? WHERE id = ?', [horaCobro, prestamoId]);
  });
}

export async function crearPrestamo(datos: DatosPrestamo): Promise<string> {
  let id = '';
  await transaccion(async (base) => {
    id = await insertarPrestamo(base, datos);
  });
  return id;
}

export interface DatosRenovacion extends DatosPrestamo {
  prestamoAnteriorId: string;
  /** Saldo que se descuenta del préstamo nuevo (0 si no se descuenta). */
  saldoDescontado: number;
}

export async function renovarPrestamo(datos: DatosRenovacion): Promise<string> {
  let id = '';
  await transaccion(async (base) => {
    // Se vuelve a calcular el saldo dentro de la transacción para no descontar de más.
    const fila = await base.getFirstAsync<{ saldo: number; renovado: number }>(
      `SELECT total - COALESCE((SELECT SUM(valor) FROM pagos WHERE prestamoId = p.id AND borrado IS NULL), 0) AS saldo,
        (SELECT COUNT(*) FROM renovaciones WHERE prestamoAnteriorId = p.id AND borrado IS NULL) AS renovado
       FROM prestamos p WHERE id = ? AND borrado IS NULL`,
      [datos.prestamoAnteriorId],
    );
    if (!fila) throw new Error('No encontramos el préstamo anterior.');
    if (fila.renovado) throw new Error('Este préstamo ya fue renovado.');
    if (datos.saldoDescontado > fila.saldo) throw new Error('El saldo cambió. Revisa la renovación.');
    if (datos.saldoDescontado > datos.monto) throw new Error('El préstamo nuevo debe cubrir el saldo que se descuenta.');

    id = await insertarPrestamo(base, datos);
    if (datos.saldoDescontado > 0) {
      await insertar(base, 'pagos', {
        id: nuevoId(),
        prestamoId: datos.prestamoAnteriorId,
        valor: datos.saldoDescontado,
        fecha: datos.fechaInicio,
        nota: 'Descontado del préstamo nuevo',
        tipo: 'renovacion',
        creado: ahora(),
      });
    }
    await insertar(base, 'renovaciones', {
      id: nuevoId(),
      clienteId: datos.clienteId,
      prestamoAnteriorId: datos.prestamoAnteriorId,
      prestamoNuevoId: id,
      saldoDescontado: datos.saldoDescontado,
      efectivoEntregado: datos.monto - datos.saldoDescontado,
      fecha: datos.fechaInicio,
    });
  });
  return id;
}

export async function registrarPago(datos: { prestamoId: string; valor: number; fecha: string; nota: string }): Promise<string> {
  const id = nuevoId();
  await transaccion(async (base) => {
    const fila = await base.getFirstAsync<{ saldo: number }>(
      `SELECT total - COALESCE((SELECT SUM(valor) FROM pagos WHERE prestamoId = p.id AND borrado IS NULL), 0) AS saldo
       FROM prestamos p WHERE id = ? AND borrado IS NULL`,
      [datos.prestamoId],
    );
    if (!fila) throw new Error('No encontramos el préstamo.');
    if (datos.valor <= 0 || datos.valor > fila.saldo) throw new Error('El valor no puede ser mayor que el saldo.');
    const pago: Pago = { ...datos, id, tipo: 'abono', creado: ahora() };
    await insertar(base, 'pagos', pago);
  });
  return id;
}

export async function guardarFondo(datos: DatosFondo, id?: string): Promise<string> {
  const fondoId = id ?? nuevoId();
  await transaccion(async (base) => {
    if (id) {
      await base.runAsync(
        'UPDATE fondos SET nombre = ?, telefono = ?, monto = ?, interes = ?, fecha = ?, notas = ? WHERE id = ?',
        [datos.nombre, datos.telefono, datos.monto, datos.interes, datos.fecha, datos.notas, id],
      );
    } else {
      await insertar(base, 'fondos', { ...datos, id: fondoId, creado: ahora() });
    }
  });
  return fondoId;
}

export async function registrarPagoFondo(datos: Omit<PagoFondo, 'id' | 'creado' | 'fecha'>): Promise<void> {
  await transaccion((base) =>
    insertar(base, 'pagosFondo', { ...datos, id: nuevoId(), fecha: hoyISO(), creado: ahora() }),
  );
}

/** Borrado suave: queda marcado para poder deshacer. Devuelve la función que deshace. */
export async function borrar(tabla: 'clientes' | 'pagos' | 'fondos' | 'pagosFondo', id: string): Promise<() => Promise<void>> {
  await transaccion(async (base) => {
    await base.runAsync(`UPDATE ${tabla} SET borrado = ? WHERE id = ?`, [ahora(), id]);
  });
  return () =>
    transaccion(async (base) => {
      await base.runAsync(`UPDATE ${tabla} SET borrado = NULL WHERE id = ?`, [id]);
    });
}

/** Al borrar un préstamo que venía de una renovación, el saldo vuelve al préstamo anterior. */
export async function borrarPrestamo(id: string): Promise<() => Promise<void>> {
  const marca = `${ahora()}#${id}`;
  await transaccion(async (base) => {
    const renovacion = await base.getFirstAsync<{ prestamoAnteriorId: string }>(
      'SELECT prestamoAnteriorId FROM renovaciones WHERE prestamoNuevoId = ? AND borrado IS NULL',
      [id],
    );
    await base.runAsync('UPDATE prestamos SET borrado = ? WHERE id = ?', [marca, id]);
    if (renovacion) {
      await base.runAsync(
        "UPDATE pagos SET borrado = ? WHERE prestamoId = ? AND tipo = 'renovacion' AND borrado IS NULL",
        [marca, renovacion.prestamoAnteriorId],
      );
      await base.runAsync('UPDATE renovaciones SET borrado = ? WHERE prestamoNuevoId = ? AND borrado IS NULL', [marca, id]);
    }
  });
  return () =>
    transaccion(async (base) => {
      for (const tabla of ['prestamos', 'pagos', 'renovaciones']) {
        await base.runAsync(`UPDATE ${tabla} SET borrado = NULL WHERE borrado = ?`, [marca]);
      }
    });
}

