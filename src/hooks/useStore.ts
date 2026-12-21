/** Estado global de la app. */
import { create } from 'zustand';
import { escribirAjustes, leerAjustes, leerDatos } from '@/db/database';
import { AJUSTES_INICIALES, type Ajustes, type Datos } from '@/utils/tipos';
import { hoyISO } from '@/utils/fechas';

interface Estado extends Datos {
  listo: boolean;
  error: string;
  hoy: string;
  ajustes: Ajustes;
  iniciar: () => Promise<void>;
  /** Vacía la pantalla al cerrar sesión. */
  reiniciar: () => void;
  recargar: () => Promise<void>;
  cambiarAjustes: (cambios: Partial<Ajustes>) => Promise<void>;
  /** Ejecuta una operación de base de datos y refresca las pantallas. */
  ejecutar: <T>(operacion: () => Promise<T>) => Promise<T>;
}

export const useStore = create<Estado>((set, get) => ({
  clientes: [],
  prestamos: [],
  cuotas: [],
  pagos: [],
  renovaciones: [],
  fondos: [],
  pagosFondo: [],
  listo: false,
  error: '',
  hoy: hoyISO(),
  ajustes: AJUSTES_INICIALES,

  reiniciar: () =>
    set({
      clientes: [], prestamos: [], cuotas: [], pagos: [], renovaciones: [], fondos: [], pagosFondo: [],
      listo: false, error: '', ajustes: AJUSTES_INICIALES,
    }),

  iniciar: async () => {
    try {
      set({ error: '' });
      const ajustes = await leerAjustes();
      const datos = await leerDatos();
      set({ ...datos, ajustes, hoy: hoyISO(), listo: true });
    } catch (e) {
      console.error(e);
      set({ error: 'No pudimos abrir tus datos. Cierra la app y vuelve a abrirla.' });
    }
  },

  recargar: async () => {
    const datos = await leerDatos();
    set({ ...datos, hoy: hoyISO() });
  },

  cambiarAjustes: async (cambios) => {
    set({ ajustes: { ...get().ajustes, ...cambios } });
    await escribirAjustes(cambios);
  },

  ejecutar: async (operacion) => {
    const resultado = await operacion();
    await get().recargar();
    return resultado;
  },
}));
