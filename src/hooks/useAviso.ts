/** Aviso corto en la parte baja de la pantalla, con opción de deshacer. */
import { create } from 'zustand';

export interface Aviso {
  id: number;
  mensaje: string;
  deshacer?: () => void | Promise<void>;
}

interface EstadoAviso {
  aviso: Aviso | null;
  mostrar: (mensaje: string, deshacer?: Aviso['deshacer']) => void;
  cerrar: () => void;
}

export const useAviso = create<EstadoAviso>((set) => ({
  aviso: null,
  mostrar: (mensaje, deshacer) => set({ aviso: { id: Date.now(), mensaje, deshacer } }),
  cerrar: () => set({ aviso: null }),
}));
