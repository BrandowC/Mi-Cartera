import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTema } from '@/hooks/useTema';
import { degradadoCoral, espacio, radio } from '@/theme/theme';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  /** Posición en la lista, para que las tarjetas entren una tras otra. */
  indice?: number;
  /** Fondo con degradado coral (el texto encima debe usar SOBRE_CORAL). */
  destacada?: boolean;
  style?: StyleProp<ViewStyle>;
  etiqueta?: string;
}

export function Tarjeta({ children, onPress, indice = 0, destacada, style, etiqueta }: Props) {
  const c = useTema();
  const estilo: StyleProp<ViewStyle> = [
    {
      backgroundColor: destacada ? degradadoCoral[1] : c.tarjeta,
      borderRadius: radio.l,
      borderWidth: destacada ? 0 : 1,
      borderColor: c.borde,
      padding: espacio.l,
      gap: espacio.s,
      overflow: 'hidden',
    },
    style,
  ];
  const contenido = (
    <>
      {destacada ? (
        <LinearGradient colors={degradadoCoral} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      {children}
    </>
  );
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(indice, 8) * 60).duration(350)}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={etiqueta}
          onPress={onPress}
          style={({ pressed }) => [estilo, pressed && { opacity: 0.8 }]}
        >
          {contenido}
        </Pressable>
      ) : (
        <View style={estilo}>{contenido}</View>
      )}
    </Animated.View>
  );
}
