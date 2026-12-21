import { Alert, Platform } from 'react-native';

export function avisar(titulo: string, mensaje = ''): void {
  if (Platform.OS === 'web') globalThis.alert?.(`${titulo}\n${mensaje}`);
  else Alert.alert(titulo, mensaje);
}

export function confirmar(titulo: string, mensaje: string, accion = 'Sí, continuar', peligro = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${titulo}\n${mensaje}`) ?? false);
  return new Promise((resolver) => {
    Alert.alert(
      titulo,
      mensaje,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolver(false) },
        { text: accion, style: peligro ? 'destructive' : 'default', onPress: () => resolver(true) },
      ],
      { cancelable: true, onDismiss: () => resolver(false) },
    );
  });
}

export function mensajeDeError(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Algo salió mal. Inténtalo de nuevo.';
}
