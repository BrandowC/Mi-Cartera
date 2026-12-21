import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { SOBRE_CORAL, TOQUE_MINIMO, degradadoCoral, espacio, radio } from '@/theme/theme';
import { haptica } from '@/utils/haptica';
import { Texto } from './Texto';

export type Icono = keyof typeof Ionicons.glyphMap;

interface Props {
  titulo: string;
  onPress: () => void;
  icono?: Icono;
  variante?: 'principal' | 'secundario' | 'peligro' | 'texto';
  cargando?: boolean;
  compacto?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Boton({ titulo, onPress, icono, variante = 'principal', cargando, compacto, style }: Props) {
  const c = useTema();
  const fondo = { principal: 'transparent', secundario: c.suave, peligro: c.rojoFondo, texto: 'transparent' }[variante];
  const color = { principal: SOBRE_CORAL, secundario: c.texto, peligro: c.rojo, texto: c.acento }[variante];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      disabled={cargando}
      onPress={() => {
        haptica.toque();
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: compacto ? 48 : TOQUE_MINIMO + 4,
          paddingHorizontal: compacto ? espacio.l : espacio.xl,
          borderRadius: radio.m,
          backgroundColor: fondo,
          overflow: 'hidden',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: espacio.s,
          opacity: pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {variante === 'principal' ? (
        <LinearGradient colors={degradadoCoral} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      {cargando ? <ActivityIndicator color={color} /> : icono && <Ionicons name={icono} size={22} color={color} />}
      <Texto negrita color={color} centrado style={{ flexShrink: 1 }}>{titulo}</Texto>
    </Pressable>
  );
}
