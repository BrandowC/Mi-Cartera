import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { marca } from '@/theme/theme';
import { Texto } from './Texto';

export const NOMBRE_APP = 'Mi Cartera';

/** Moneda con barras que crecen y una flecha hacia arriba. */
export function Logo({ tamano = 40 }: { tamano?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 100 100" accessibilityLabel={`Logo de ${NOMBRE_APP}`}>
      <Circle cx="50" cy="50" r="48" fill={marca.oscuro} />
      <Circle cx="50" cy="50" r="41" fill="none" stroke="#FF8B76" strokeWidth="4" />
      <Path d="M27 70V58h10v12zM45 70V50h10v20zM63 70V42h10v28z" fill={marca.durazno} />
      <Path d="M24 48L42 34L52 41L70 24" fill="none" stroke={marca.coral} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M60 22H73V35" fill="none" stroke={marca.coral} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Logo y nombre, centrados. */
export function LogoConNombre({ tamano = 40, color = '#FFFFFF' }: { tamano?: number; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <Logo tamano={tamano} />
      <Texto negrita style={{ color, fontSize: tamano * 0.58 }}>{NOMBRE_APP}</Texto>
    </View>
  );
}
