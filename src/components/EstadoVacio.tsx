import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { espacio, marca } from '@/theme/theme';
import { Boton } from './Boton';
import { Texto } from './Texto';

export type Dibujo = 'clientes' | 'prestamos' | 'cobros' | 'capital';

export function Ilustracion({ dibujo, tamano = 160 }: { dibujo: Dibujo; tamano?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 160 160">
      <Circle cx="80" cy="80" r="76" fill="#E3EFF2" />
      <Circle cx="28" cy="36" r="6" fill={marca.durazno} />
      <Circle cx="136" cy="116" r="9" fill={marca.durazno} />
      {dibujo === 'clientes' && (
        <>
          <Circle cx="108" cy="62" r="17" fill={marca.durazno} />
          <Path d="M80 120c0-22 12-34 28-34s28 12 28 34z" fill={marca.durazno} />
          <Circle cx="64" cy="62" r="23" fill={marca.coral} />
          <Path d="M24 128c0-28 17-42 40-42s40 14 40 42z" fill={marca.medio} />
        </>
      )}
      {dibujo === 'prestamos' && (
        <>
          <Rect x="28" y="52" width="104" height="62" rx="10" fill={marca.coral} />
          <Rect x="38" y="62" width="84" height="42" rx="6" fill="none" stroke={marca.claro} strokeWidth="3" />
          <Circle cx="80" cy="83" r="14" fill={marca.claro} />
          <Path d="M80 76v14M75 81l5-5 5 5" fill="none" stroke={marca.medio} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <Rect x="40" y="120" width="80" height="8" rx="4" fill={marca.durazno} />
        </>
      )}
      {dibujo === 'cobros' && (
        <>
          <Rect x="36" y="42" width="88" height="86" rx="12" fill="#FFFFFF" stroke={marca.coral} strokeWidth="4" />
          <Path d="M36 66h88" stroke={marca.coral} strokeWidth="4" />
          <Path d="M58 30v20M102 30v20" stroke={marca.medio} strokeWidth="8" strokeLinecap="round" />
          <Path d="M58 96l15 15 30-30" fill="none" stroke={marca.medio} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {dibujo === 'capital' && (
        <>
          <Circle cx="64" cy="94" r="32" fill={marca.coral} />
          <Circle cx="98" cy="68" r="32" fill={marca.medio} stroke="#E3EFF2" strokeWidth="4" />
          <Path d="M98 52v32M107 58c-3-5-17-6-17 3 0 8 17 5 17 13 0 9-15 8-18 3" fill="none" stroke={marca.claro} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

export function EstadoVacio({ dibujo, titulo, texto, accion, onAccion }: {
  dibujo: Dibujo;
  titulo: string;
  texto?: string;
  accion?: string;
  onAccion?: () => void;
}) {
  return (
    <Animated.View entering={FadeIn.duration(400)} style={{ alignItems: 'center', gap: espacio.m, paddingVertical: espacio.xl }}>
      <Ilustracion dibujo={dibujo} />
      <View style={{ gap: espacio.xs, paddingHorizontal: espacio.l }}>
        <Texto tipo="grande" negrita centrado>{titulo}</Texto>
        {texto ? <Texto suave centrado>{texto}</Texto> : null}
      </View>
      {accion && onAccion ? <Boton titulo={accion} icono="add" onPress={onAccion} /> : null}
    </Animated.View>
  );
}
