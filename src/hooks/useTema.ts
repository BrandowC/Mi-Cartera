import { useColorScheme } from 'react-native';
import { coloresClaros, coloresOscuros, type Colores } from '@/theme/theme';
import { useStore } from './useStore';

export function useTema(): Colores {
  const preferencia = useStore((s) => s.ajustes.tema);
  const sistema = useColorScheme();
  const oscuro = preferencia === 'oscuro' || (preferencia === 'sistema' && sistema === 'dark');
  return oscuro ? coloresOscuros : coloresClaros;
}
