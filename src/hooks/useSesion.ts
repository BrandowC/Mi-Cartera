/**
 * Sesión del usuario. El token de refresco queda en el almacén cifrado.
 * Con una sesión guardada la app abre sin internet; el servidor solo se
 * necesita para entrar, registrarse, recuperar la clave y leer fotos.
 */
import { create } from 'zustand';
import { almacen } from '@/auth/almacen';
import { ErrorApi, pedir } from '@/auth/api';

const CLAVE = 'micartera.sesion';
const CORREO = 'micartera.correo';

export interface Usuario {
  id: number;
  correo: string;
  /** Las cuentas anteriores al nombre lo traen vacío. */
  nombre: string;
}

interface Respuesta {
  usuario: Usuario;
  accessToken: string;
  refreshToken: string;
}

interface Estado {
  estado: 'cargando' | 'fuera' | 'dentro';
  usuario: Usuario | null;
  /** Acaba de escribir la contraseña: no hace falta pedir el PIN. */
  recienEntro: boolean;
  correoRecordado: string;
  iniciar: () => Promise<void>;
  entrar: (correo: string, clave: string, recordar: boolean) => Promise<void>;
  registrar: (nombre: string, correo: string, clave: string) => Promise<void>;
  cambiarNombre: (nombre: string) => Promise<void>;
  pedirCodigo: (correo: string) => Promise<void>;
  restablecer: (correo: string, codigo: string, clave: string) => Promise<void>;
  cambiarClave: (claveActual: string, claveNueva: string) => Promise<void>;
  eliminarCuenta: (clave: string) => Promise<void>;
  salir: () => Promise<void>;
  renovarSesion: () => Promise<void>;
}

let tokens = { access: '', refresh: '' };
let recordar = true;
let renovando: Promise<void> | null = null;

export const useSesion = create<Estado>((set, get) => {
  const guardar = async (r: Respuesta) => {
    tokens = { access: r.accessToken, refresh: r.refreshToken };
    if (recordar) {
      await almacen.escribir(CLAVE, JSON.stringify({ usuario: r.usuario, ...tokens }));
      await almacen.escribir(CORREO, r.usuario.correo);
    } else {
      await almacen.borrar(CLAVE);
      await almacen.borrar(CORREO);
    }
    set({ usuario: r.usuario, correoRecordado: recordar ? r.usuario.correo : '' });
  };

  const abrir = async (r: Respuesta) => {
    await guardar(r);
    set({ estado: 'dentro', recienEntro: true });
  };

  const olvidar = async () => {
    tokens = { access: '', refresh: '' };
    await almacen.borrar(CLAVE);
    set({ estado: 'fuera', usuario: null, recienEntro: false });
  };

  /** Renueva los tokens una sola vez aunque se pida desde varios lugares. */
  const renovar = () => {
    renovando ??= pedir<Respuesta>('/auth/refrescar', { refreshToken: tokens.refresh })
      .then(guardar)
      .catch(async (e) => {
        // Solo se cierra la sesión si el servidor la rechaza; sin internet se sigue adentro.
        if (e instanceof ErrorApi && e.estado === 401) await olvidar();
        throw e;
      })
      .finally(() => {
        renovando = null;
      });
    return renovando;
  };

  return {
    estado: 'cargando',
    usuario: null,
    recienEntro: false,
    correoRecordado: '',
    renovarSesion: () => renovar(),

    iniciar: async () => {
      try {
        const correoRecordado = (await almacen.leer(CORREO)) ?? '';
        const guardada = await almacen.leer(CLAVE);
        if (!guardada) {
          set({ estado: 'fuera', correoRecordado });
          return;
        }
        const { usuario, access, refresh } = JSON.parse(guardada);
        tokens = { access, refresh };
        recordar = true;
        set({ estado: 'dentro', usuario: { nombre: '', ...usuario }, correoRecordado });
        renovar().catch(() => undefined);
      } catch (e) {
        console.warn('No se pudo leer la sesión', e);
        set({ estado: 'fuera' });
      }
    },

    entrar: async (correo, clave, quiereRecordar) => {
      const r = await pedir<Respuesta>('/auth/entrar', { correo, clave });
      recordar = quiereRecordar;
      await abrir(r);
    },

    registrar: async (nombre, correo, clave) => {
      const r = await pedir<Respuesta>('/auth/registro', { nombre, correo, clave });
      recordar = true;
      await abrir(r);
    },

    cambiarNombre: async (nombre) => {
      await renovar();
      const { usuario } = await pedir<{ usuario: Usuario }>('/auth/nombre', { nombre }, { token: tokens.access });
      set({ usuario });
      if (recordar) await almacen.escribir(CLAVE, JSON.stringify({ usuario, ...tokens }));
    },

    pedirCodigo: async (correo) => {
      await pedir('/auth/olvide', { correo });
    },

    restablecer: async (correo, codigo, clave) => {
      const r = await pedir<Respuesta>('/auth/restablecer', { correo, codigo, clave });
      recordar = true;
      await abrir(r);
    },

    cambiarClave: async (claveActual, claveNueva) => {
      await renovar();
      await guardar(await pedir<Respuesta>('/auth/cambiar', { claveActual, claveNueva }, { token: tokens.access }));
    },

    eliminarCuenta: async (clave) => {
      await renovar();
      await pedir('/auth/cuenta', { clave }, { token: tokens.access, metodo: 'DELETE' });
      await almacen.borrar(CORREO);
      set({ correoRecordado: '' });
      await olvidar();
    },

    salir: async () => {
      const refreshToken = tokens.refresh;
      await olvidar();
      // Si no hay internet, el token vence solo en el servidor.
      if (get().estado === 'fuera') pedir('/auth/salir', { refreshToken }).catch(() => undefined);
    },
  };
});

/** Petición con la sesión abierta; si el token venció, lo renueva y reintenta. */
export async function pedirConSesion<T>(ruta: string, cuerpo: object): Promise<T> {
  const enviar = () => pedir<T>(ruta, cuerpo, { token: tokens.access, espera: 60_000 });
  try {
    return await enviar();
  } catch (e) {
    if (!(e instanceof ErrorApi) || e.estado !== 401) throw e;
    await useSesion.getState().renovarSesion();
    return await enviar();
  }
}

/** Envía una foto al servidor y devuelve el texto que encontró. */
export async function leerFotoEnServidor(imagen: string): Promise<string> {
  const enviar = () => pedir<{ texto: string }>('/ocr', { imagen }, { token: tokens.access, espera: 90_000 });
  try {
    return (await enviar()).texto;
  } catch (e) {
    if (!(e instanceof ErrorApi) || e.estado !== 401) throw e;
    await useSesion.getState().renovarSesion();
    return (await enviar()).texto;
  }
}
