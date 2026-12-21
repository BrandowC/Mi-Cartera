/** Barra de avance de un préstamo: un emoji viaja a medida que se paga. */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useTema } from '@/hooks/useTema';
import { degradadoCoral, espacio } from '@/theme/theme';
import { razon } from '@/utils/tablero';
import { Texto } from './Texto';

export function etapaDe(avance: number, mora: boolean): { emoji: string; frase: string } {
  if (avance >= 1) return { emoji: '🏆', frase: '¡Pagado por completo!' };
  if (mora) return { emoji: '🐢', frase: 'Va atrasado' };
  if (avance <= 0) return { emoji: '🛫', frase: 'Listo para despegar' };
  if (avance < 0.5) return { emoji: '🚀', frase: 'Despegó' };
  if (avance < 0.75) return { emoji: '🚀', frase: 'Va por la mitad' };
  return { emoji: '🛸', frase: '¡Casi llega!' };
}

interface Props {
  parte: number;
  total: number;
  mora?: boolean;
  /** Avance desde el que arranca la animación (por ejemplo, antes del último pago). */
  desde?: number;
  grande?: boolean;
}

export function BarraCohete({ parte, total, mora = false, desde = 0, grande }: Props) {
  const c = useTema();
  const meta = razon(parte, total);
  const { emoji, frase } = etapaDe(meta, mora);
  const alto = grande ? 20 : 14;
  const cohete = grande ? 46 : 32;
  const avance = useSharedValue(desde);
  const salto = useSharedValue(0);

  useEffect(() => {
    const duracion = grande ? 1800 : 1100;
    avance.value = withDelay(350, withTiming(meta, { duration: duracion, easing: Easing.inOut(Easing.cubic) }));
    // Brinquitos mientras avanza.
    salto.value = withDelay(
      350,
      withRepeat(withSequence(withTiming(-5, { duration: duracion / 12 }), withTiming(0, { duration: duracion / 12 })), 6),
    );
  }, [meta, grande, avance, salto]);

  const relleno = useAnimatedStyle(() => ({ width: `${avance.value * 100}%` }));
  const viajero = useAnimatedStyle(() => ({ left: `${avance.value * 100}%`, transform: [{ translateY: salto.value }] }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${Math.round(meta * 100)}% pagado. ${frase}`}
      style={{ gap: espacio.xs }}
    >
      <View style={{ height: cohete + 10, justifyContent: 'center', paddingHorizontal: cohete / 2 }}>
        <View>
          <View style={{ height: alto, borderRadius: alto / 2, backgroundColor: c.suave, overflow: 'hidden' }}>
            <Animated.View style={[{ height: alto, borderRadius: alto / 2, overflow: 'hidden' }, relleno]}>
              <LinearGradient colors={degradadoCoral} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
            </Animated.View>
          </View>
          <Animated.View style={[{ position: 'absolute', top: alto / 2 - cohete / 2 - 2, width: cohete, marginLeft: -cohete / 2, alignItems: 'center' }, viajero]}>
            {/* El cohete apunta en diagonal: se gira para que mire hacia la meta. */}
            <Text allowFontScaling={false} style={{ fontSize: cohete * 0.8, lineHeight: cohete, transform: [{ rotate: emoji === '🚀' ? '45deg' : '0deg' }] }}>
              {emoji}
            </Text>
          </Animated.View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Texto tipo="mini" suave>{frase}</Texto>
        <Texto tipo="mini" negrita>{Math.round(meta * 100)}% 🏁</Texto>
      </View>
    </View>
  );
}
