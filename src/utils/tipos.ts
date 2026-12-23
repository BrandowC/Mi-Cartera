export type Frecuencia = 'diario' | 'cada5' | 'semanal' | 'quincenal' | 'mensual';

/** cuota: cada pago lleva capital + interés. interes: solo interés y el capital al final. */
export type FormaCobro = 'cuota' | 'interes';

export interface Cliente {
  id: string;
  nombre: string;
  cedula: string;
  celular: string;
  celular2: string;
  direccion: string;
  barrio: string;
  ciudad: string;
  refNombre: string;
  refTelefono: string;
  foto: string;
  notas: string;
  creado: string;
}

export interface Prestamo {
  id: string;
  clienteId: string;
  monto: number;
  /** Porcentaje mensual. */
  interes: number;
  frecuencia: Frecuencia;
  forma: FormaCobro;
  numCuotas: number;
  fechaInicio: string;
  interesTotal: number;
  total: number;
  /** "HH:MM" a la que se cobra; vacío usa la hora general de los avisos. */
  horaCobro?: string;
  creado: string;
}

export interface Cuota {
  id: string;
  prestamoId: string;
  numero: number;
  fecha: string;
  valor: number;
  interes: number;
}

export type TipoPago = 'abono' | 'renovacion';

export interface Pago {
  id: string;
  prestamoId: string;
  valor: number;
  fecha: string;
  nota: string;
  tipo: TipoPago;
  creado: string;
}

export interface Renovacion {
  id: string;
  clienteId: string;
  prestamoAnteriorId: string;
  prestamoNuevoId: string;
  saldoDescontado: number;
  efectivoEntregado: number;
  fecha: string;
}

/** Plata que le prestaron al dueño de la app. */
export interface Fondo {
  id: string;
  nombre: string;
  telefono: string;
  monto: number;
  interes: number;
  fecha: string;
  notas: string;
  creado: string;
}

export interface PagoFondo {
  id: string;
  fondoId: string;
  valor: number;
  fecha: string;
  tipo: 'interes' | 'capital';
  creado: string;
}

export type Tema = 'claro' | 'oscuro' | 'sistema';

export interface Ajustes {
  recordatorios: boolean;
  horaRecordatorio: number;
  /** Foto de quien usa la app. */
  fotoPerfil: string;
  tema: Tema;
  bloqueo: boolean;
  biometria: boolean;
  onboardingVisto: boolean;
}

export const AJUSTES_INICIALES: Ajustes = {
  recordatorios: false,
  horaRecordatorio: 8,
  fotoPerfil: '',
  tema: 'oscuro',
  bloqueo: false,
  biometria: false,
  onboardingVisto: false,
};

export interface Datos {
  clientes: Cliente[];
  prestamos: Prestamo[];
  cuotas: Cuota[];
  pagos: Pago[];
  renovaciones: Renovacion[];
  fondos: Fondo[];
  pagosFondo: PagoFondo[];
}
