/** Almacén cifrado del celular. En web (solo para pruebas) se usa localStorage. */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const esWeb = Platform.OS === 'web';

export const almacen = {
  leer: async (clave: string) => (esWeb ? globalThis.localStorage.getItem(clave) : SecureStore.getItemAsync(clave)),
  escribir: async (clave: string, valor: string) =>
    esWeb ? globalThis.localStorage.setItem(clave, valor) : SecureStore.setItemAsync(clave, valor),
  borrar: async (clave: string) => (esWeb ? globalThis.localStorage.removeItem(clave) : SecureStore.deleteItemAsync(clave)),
};
