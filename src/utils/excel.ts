/** Arma el Excel con los clientes, préstamos, cuotas, pagos y la plata prestada. */
import { fechaCorta } from './fechas';
import { resumirFondo } from './fondos';
import { FRECUENCIAS, resumirPrestamo, type EstadoCuota, type EstadoPrestamo, type Resumen } from './prestamos';
import type { Datos } from './tipos';
import { serialDeFecha, type Celda, type Hoja } from './xlsx';

const ESTADO: Record<EstadoPrestamo | EstadoCuota | 'sin', Celda> = {
  aldia: { valor: 'Al día', tono: 'verde' },
  porvencer: { valor: 'Por vencer', tono: 'amarillo' },
  mora: { valor: 'En mora', tono: 'rojo' },
  pagado: { valor: 'Pagado', tono: 'verde' },
  renovado: { valor: 'Renovado', tono: 'verde' },
  pagada: { valor: 'Pagada', tono: 'verde' },
  vencida: { valor: 'Vencida', tono: 'rojo' },
  hoy: { valor: 'Hoy', tono: 'amarillo' },
  parcial: { valor: 'Abonada', tono: 'amarillo' },
  pendiente: 'Pendiente',
  sin: 'Sin préstamos',
};

export function hojasDeDatos(datos: Datos, hoy: string): Hoja[] {
  const resumenes = datos.prestamos.map((p) =>
    resumirPrestamo(p, datos.cuotas.filter((c) => c.prestamoId === p.id), datos.pagos.filter((x) => x.prestamoId === p.id), hoy),
  );
  const nombres = new Map(datos.clientes.map((c) => [c.id, c.nombre]));
  const porId = new Map(resumenes.map((r) => [r.prestamo.id, r]));
  const nombreDe = (r?: Resumen) => (r ? (nombres.get(r.prestamo.clienteId) ?? '') : '');
  const sumar = (lista: Resumen[], de: (r: Resumen) => number) => lista.reduce((s, r) => s + de(r), 0);
  const subtitulo = `Mi Cartera · generado el ${fechaCorta(hoy)}`;

  const clientes: Hoja = {
    nombre: 'Clientes',
    titulo: 'Mis clientes',
    subtitulo,
    columnas: [
      { titulo: 'Nombre', ancho: 30 },
      { titulo: 'Cédula', ancho: 16 },
      { titulo: 'Celular', ancho: 15 },
      { titulo: 'Celular alterno', ancho: 17 },
      { titulo: 'Dirección', ancho: 28 },
      { titulo: 'Barrio', ancho: 18 },
      { titulo: 'Ciudad', ancho: 15 },
      { titulo: 'Referencia', ancho: 22 },
      { titulo: 'Tel. referencia', ancho: 17 },
      { titulo: 'Total prestado', ancho: 17, tipo: 'dinero', total: true },
      { titulo: 'Total pagado', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Saldo', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Estado', ancho: 15 },
      { titulo: 'Notas', ancho: 32 },
    ],
    filas: datos.clientes.map((c) => {
      const suyos = resumenes.filter((r) => r.prestamo.clienteId === c.id);
      const estado = !suyos.length ? 'sin' : suyos.some((r) => r.estado === 'mora') ? 'mora' : suyos.some((r) => r.saldo > 0) ? 'aldia' : 'pagado';
      return [
        c.nombre, c.cedula, c.celular, c.celular2, c.direccion, c.barrio, c.ciudad, c.refNombre, c.refTelefono,
        sumar(suyos, (r) => r.prestamo.monto), sumar(suyos, (r) => r.pagado), sumar(suyos, (r) => r.saldo),
        ESTADO[estado], c.notas,
      ];
    }),
  };

  const prestamos: Hoja = {
    nombre: 'Préstamos',
    titulo: 'Préstamos',
    subtitulo,
    columnas: [
      { titulo: 'Cliente', ancho: 30 },
      { titulo: 'Fecha', ancho: 13, tipo: 'fecha' },
      { titulo: 'Monto', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Interés mensual', ancho: 17, tipo: 'porcentaje' },
      { titulo: 'Interés total', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Total a pagar', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Pagado', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Saldo', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Frecuencia', ancho: 15 },
      { titulo: 'Cuotas pagadas', ancho: 17 },
      { titulo: 'Estado', ancho: 15 },
    ],
    filas: resumenes.map((r) => {
      const p = r.prestamo;
      return [
        nombreDe(r), serialDeFecha(p.fechaInicio), p.monto, p.interes, p.interesTotal, p.total, r.pagado, r.saldo,
        FRECUENCIAS[p.frecuencia].nombre, `${r.cuotasPagadas} de ${r.cuotas.length}`, ESTADO[r.estado],
      ];
    }),
  };

  const cuotas: Hoja = {
    nombre: 'Cuotas',
    titulo: 'Cuotas',
    subtitulo,
    columnas: [
      { titulo: 'Cliente', ancho: 30 },
      { titulo: 'Préstamo del', ancho: 15, tipo: 'fecha' },
      { titulo: 'Cuota', ancho: 9, tipo: 'numero' },
      { titulo: 'Vence', ancho: 13, tipo: 'fecha' },
      { titulo: 'Valor', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Pagado', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Falta', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Estado', ancho: 15 },
    ],
    filas: resumenes.flatMap((r) =>
      r.cuotas.map((c) => [
        nombreDe(r), serialDeFecha(r.prestamo.fechaInicio), c.numero, serialDeFecha(c.fecha), c.valor, c.pagado, c.falta, ESTADO[c.estado],
      ]),
    ),
  };

  const pagos: Hoja = {
    nombre: 'Pagos',
    titulo: 'Pagos recibidos',
    subtitulo,
    columnas: [
      { titulo: 'Fecha', ancho: 13, tipo: 'fecha' },
      { titulo: 'Cliente', ancho: 30 },
      { titulo: 'Valor', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Tipo', ancho: 28 },
      { titulo: 'Nota', ancho: 36 },
    ],
    filas: datos.pagos.map((p) => [
      serialDeFecha(p.fecha), nombreDe(porId.get(p.prestamoId)), p.valor,
      p.tipo === 'abono' ? 'Pago recibido' : 'Descontado en renovación', p.nota,
    ]),
  };

  const fondos: Hoja = {
    nombre: 'Me prestaron',
    titulo: 'Plata que me prestaron',
    subtitulo,
    columnas: [
      { titulo: 'Quién', ancho: 30 },
      { titulo: 'Fecha', ancho: 13, tipo: 'fecha' },
      { titulo: 'Me prestaron', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Interés mensual', ancho: 17, tipo: 'porcentaje' },
      { titulo: 'Capital que debo', ancho: 18, tipo: 'dinero', total: true },
      { titulo: 'Interés al mes', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Interés pagado', ancho: 16, tipo: 'dinero', total: true },
      { titulo: 'Interés por pagar', ancho: 18, tipo: 'dinero', total: true },
    ],
    filas: datos.fondos.map((f) => {
      const r = resumirFondo(f, datos.pagosFondo.filter((p) => p.fondoId === f.id), hoy);
      return [f.nombre, serialDeFecha(f.fecha), f.monto, f.interes, r.capitalPendiente, r.interesMensual, r.interesPagado, r.interesPendiente];
    }),
  };

  return [clientes, prestamos, cuotas, pagos, fondos];
}
