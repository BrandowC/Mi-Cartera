import { Pressable, Text } from 'react-native';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';

/** Botón de día y noche: cambia entre tema claro y oscuro. */
export function BotonTema() {
  const oscuro = useTema().esOscuro;
  const cambiar = useStore((s) => s.cambiarAjustes);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={oscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      onPress={() => cambiar({ tema: oscuro ? 'claro' : 'oscuro' })}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255,255,255,0.18)',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontSize: 24 }}>{oscuro ? '🌙' : '☀️'}</Text>
    </Pressable>
  );
}
