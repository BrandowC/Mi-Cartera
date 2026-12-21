import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const activa = Platform.OS !== 'web';
const ignorar = () => undefined;

export const haptica = {
  toque: () => {
    if (activa) Haptics.selectionAsync().catch(ignorar);
  },
  exito: () => {
    if (activa) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignorar);
  },
  error: () => {
    if (activa) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(ignorar);
  },
};
