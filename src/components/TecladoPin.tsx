import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { haptica } from '@/utils/haptica';
import { Texto } from './Texto';

export const LARGO_PIN = 4;

/** Teclado numérico grande para el PIN. Se dibuja sobre fondo azul oscuro. */
export function TecladoPin({ pin, onChange }: { pin: string; onChange: (pin: string) => void }) {
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'borrar'];
  return (
    <View style={{ alignItems: 'center', gap: 24 }}>
      <View style={{ flexDirection: 'row', gap: 18 }} accessibilityLabel={`${pin.length} de ${LARGO_PIN} números escritos`}>
        {Array.from({ length: LARGO_PIN }, (_, i) => (
          <View key={i} style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: i < pin.length ? '#FFFFFF' : 'transparent' }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 264, gap: 12 }}>
        {teclas.map((t) =>
          t === '' ? (
            <View key="vacia" style={{ width: 80, height: 68 }} />
          ) : (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityLabel={t === 'borrar' ? 'Borrar' : t}
              onPress={() => {
                haptica.toque();
                if (t === 'borrar') onChange(pin.slice(0, -1));
                else if (pin.length < LARGO_PIN) onChange(pin + t);
              }}
              style={({ pressed }) => ({ width: 80, height: 68, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.14)' })}
            >
              {t === 'borrar' ? <Ionicons name="backspace" size={28} color="#FFFFFF" /> : <Texto tipo="titulo" negrita color="#FFFFFF">{t}</Texto>}
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}
