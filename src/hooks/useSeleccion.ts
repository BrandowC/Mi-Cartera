/** Pasa el cliente recién creado de vuelta al asistente de préstamo. */
import { create } from 'zustand';

export const useSeleccion = create<{ clienteNuevo: string; elegir: (id: string) => void }>((set) => ({
  clienteNuevo: '',
  elegir: (clienteNuevo) => set({ clienteNuevo }),
}));
