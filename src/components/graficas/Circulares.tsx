/** Dona de avance y medidor de media luna. */
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { useAnimado } from '@/hooks/useAnimado';
import { useTema } from '@/hooks/useTema';
import { marca } from '@/theme/theme';
import { Texto } from '../Texto';

const porciento = (v: number) => `${Math.round(v * 100)}%`;

export function Dona({ valor, tamano = 112 }: { valor: number; tamano?: number }) {
  const c = useTema();
  const avance = useAnimado(valor);
  const radio = 42;
  const vuelta = 2 * Math.PI * radio;
  return (
    <View style={{ width: tamano, height: tamano }} accessible accessibilityLabel={porciento(valor)}>
      <Svg width={tamano} height={tamano} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="dona" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={marca.durazno} />
            <Stop offset="1" stopColor={marca.coral} />
          </LinearGradient>
        </Defs>
        <Circle cx="50" cy="50" r={radio} stroke={c.suave} strokeWidth="11" fill="none" />
        {/* El arco empieza arriba y avanza como un reloj. */}
        <Path
          d={`M50 ${50 - radio}A${radio} ${radio} 0 1 1 50 ${50 + radio}A${radio} ${radio} 0 1 1 50 ${50 - radio}`}
          fill="none" stroke="url(#dona)" strokeWidth="11" strokeLinecap="round"
          strokeDasharray={[vuelta, vuelta]} strokeDashoffset={vuelta * (1 - avance)} opacity={avance > 0.005 ? 1 : 0}
        />
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Texto tipo="titulo" negrita>{porciento(avance)}</Texto>
      </View>
    </View>
  );
}

/** Punto sobre la media luna: 0 a la izquierda, 1 a la derecha. */
function punto(v: number, radio: number) {
  const angulo = Math.PI * (1 - v);
  return [100 + radio * Math.cos(angulo), 100 - radio * Math.sin(angulo)] as const;
}

const arco = (hasta: number, radio: number) => {
  const [x0, y0] = punto(0, radio);
  const [x1, y1] = punto(hasta, radio);
  return `M${x0} ${y0}A${radio} ${radio} 0 0 1 ${x1} ${y1}`;
};

export function Medidor({ valor, titulo, detalle }: { valor: number; titulo: string; detalle: string }) {
  const c = useTema();
  const avance = useAnimado(valor, 1200);
  const [ax, ay] = punto(avance, 50);
  return (
    <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`${detalle} ${titulo}. ${porciento(valor)}`}>
      <Svg width="100%" height={150} viewBox="0 0 200 120">
        <Defs>
          <LinearGradient id="medidor" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={marca.durazno} />
            <Stop offset="1" stopColor={marca.coral} />
          </LinearGradient>
        </Defs>
        <Path d={arco(1, 82)} stroke={c.suave} strokeWidth="16" strokeLinecap="round" fill="none" />
        {avance > 0.005 ? <Path d={arco(avance, 82)} stroke="url(#medidor)" strokeWidth="16" strokeLinecap="round" fill="none" /> : null}
        {Array.from({ length: 9 }, (_, i) => {
          const [x, y] = punto(i / 8, 64);
          return <Circle key={i} cx={x} cy={y} r="2.2" fill={i / 8 <= avance ? marca.coral : c.borde} />;
        })}
        <Line x1="100" y1="100" x2={ax} y2={ay} stroke={marca.durazno} strokeWidth="4" strokeLinecap="round" />
        <Circle cx="100" cy="100" r="8" fill={marca.coral} />
        <Circle cx="100" cy="100" r="3" fill={c.tarjeta} />
      </Svg>
      <Texto tipo="enorme" negrita>{titulo}</Texto>
      <Texto tipo="pequena" suave centrado>{detalle} · {porciento(valor)} recuperado</Texto>
    </View>
  );
}
