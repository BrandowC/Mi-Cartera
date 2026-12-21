/** Líneas onduladas, barras mensuales y radar. */
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Rect, Stop, Text as TextoSvg } from 'react-native-svg';
import { useAnimado } from '@/hooks/useAnimado';
import { useTema } from '@/hooks/useTema';
import { espacio, marca } from '@/theme/theme';
import { formatCOP, formatCorto } from '@/utils/formato';
import { Texto } from '../Texto';

function useAncho() {
  const [ancho, setAncho] = useState(0);
  return [ancho, (e: { nativeEvent: { layout: { width: number } } }) => setAncho(e.nativeEvent.layout.width)] as const;
}

/** Curva suave que pasa por todos los puntos. */
export function curva(puntos: [number, number][]): string {
  return puntos.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = puntos[i - 1];
    const medio = (px + x) / 2;
    return `${d}C${medio} ${py} ${medio} ${y} ${x} ${y}`;
  }, '');
}

export function Leyenda({ series }: { series: { nombre: string; color: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.l }}>
      {series.map((s) => (
        <View key={s.nombre} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: s.color }} />
          <Texto tipo="mini" suave>{s.nombre}</Texto>
        </View>
      ))}
    </View>
  );
}

const ALTO = 150;
const BASE = ALTO - 22;

export function Ondas({ datos }: { datos: { etiqueta: string; cobrado: number; prestado: number }[] }) {
  const c = useTema();
  const [ancho, medir] = useAncho();
  const avance = useAnimado(1, 1200);
  const maximo = Math.max(1, ...datos.flatMap((d) => [d.cobrado, d.prestado]));
  const x = (i: number) => 14 + (i * (ancho - 28)) / Math.max(datos.length - 1, 1);
  const puntos = (clave: 'cobrado' | 'prestado') =>
    datos.map((d, i): [number, number] => [x(i), BASE - (d[clave] / maximo) * (BASE - 16) * avance]);
  const cobrado = puntos('cobrado');
  const series = [{ nombre: 'Cobrado', color: marca.coral }, { nombre: 'Prestado', color: marca.menta }];

  return (
    <View style={{ gap: espacio.s }}>
      <Leyenda series={series} />
      <View
        onLayout={medir}
        accessible
        accessibilityLabel={datos.map((d) => `${d.etiqueta}: cobrado ${formatCOP(d.cobrado)}, prestado ${formatCOP(d.prestado)}`).join('. ')}
        style={{ height: ALTO }}
      >
        {ancho > 0 && (
          <Svg width={ancho} height={ALTO}>
            <Defs>
              <LinearGradient id="onda" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={marca.coral} stopOpacity="0.45" />
                <Stop offset="1" stopColor={marca.coral} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {[0, 1, 2].map((i) => <Line key={i} x1="0" x2={ancho} y1={16 + (i * (BASE - 16)) / 2} y2={16 + (i * (BASE - 16)) / 2} stroke={c.borde} strokeWidth="1" />)}
            <Path d={`${curva(cobrado)}L${x(datos.length - 1)} ${BASE}L${x(0)} ${BASE}Z`} fill="url(#onda)" />
            <Path d={curva(puntos('prestado'))} stroke={marca.menta} strokeWidth="2.5" strokeDasharray={[7, 5]} fill="none" />
            <Path d={curva(cobrado)} stroke={marca.coral} strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <Circle cx={cobrado[cobrado.length - 1][0]} cy={cobrado[cobrado.length - 1][1]} r="6" fill={marca.coral} stroke={c.tarjeta} strokeWidth="2" />
            {datos.map((d, i) => (
              <TextoSvg key={i} x={x(i)} y={ALTO - 5} fontSize="12" fontFamily="sans-serif" fill={c.textoSuave} textAnchor="middle">{d.etiqueta}</TextoSvg>
            ))}
          </Svg>
        )}
      </View>
    </View>
  );
}

export function Barras({ datos }: { datos: { etiqueta: string; cobrado: number }[] }) {
  const c = useTema();
  const [ancho, medir] = useAncho();
  const avance = useAnimado(1, 1000);
  const maximo = Math.max(1, ...datos.map((d) => d.cobrado));
  const columna = ancho / Math.max(datos.length, 1);
  const grosor = Math.min(columna * 0.5, 24);
  return (
    <View style={{ gap: espacio.xs }}>
      <Texto tipo="mini" suave>Mes más alto: {formatCorto(maximo === 1 ? 0 : maximo)}</Texto>
      <View onLayout={medir} accessible accessibilityLabel={datos.map((d) => `${d.etiqueta}: ${formatCOP(d.cobrado)}`).join('. ')} style={{ height: ALTO }}>
        {ancho > 0 && (
          <Svg width={ancho} height={ALTO}>
            <Defs>
              <LinearGradient id="barra" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={marca.durazno} />
                <Stop offset="1" stopColor={marca.coral} />
              </LinearGradient>
            </Defs>
            {datos.map((d, i) => {
              const alto = Math.max((d.cobrado / maximo) * (BASE - 8) * avance, 4);
              return <Rect key={`b${i}`} x={i * columna + (columna - grosor) / 2} y={BASE - alto} width={grosor} height={alto} rx="5" fill={d.cobrado ? 'url(#barra)' : c.suave} />;
            })}
            {datos.map((d, i) => (
              <TextoSvg key={`t${i}`} x={i * columna + columna / 2} y={ALTO - 5} fontSize="12" fontFamily="sans-serif" fill={c.textoSuave} textAnchor="middle">{d.etiqueta}</TextoSvg>
            ))}
          </Svg>
        )}
      </View>
    </View>
  );
}

/** Radar con su leyenda de barritas al lado. */
export function Radar({ ejes }: { ejes: { nombre: string; valor: number }[] }) {
  const c = useTema();
  const avance = useAnimado(1, 1200);
  const vertice = (i: number, r: number) => {
    const angulo = (2 * Math.PI * i) / ejes.length - Math.PI / 2;
    return `${60 + r * Math.cos(angulo)},${60 + r * Math.sin(angulo)}`;
  };
  const poligono = (radio: (i: number) => number) => ejes.map((_, i) => vertice(i, radio(i))).join(' ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Svg width="100%" height={150} viewBox="0 0 120 120">
          {[52, 36, 20].map((r) => <Polygon key={r} points={poligono(() => r)} fill="none" stroke={c.textoSuave} strokeOpacity="0.5" strokeWidth="0.8" />)}
          {ejes.map((e, i) => {
            const [x, y] = vertice(i, 52).split(',');
            return <Line key={e.nombre} x1="60" y1="60" x2={x} y2={y} stroke={c.textoSuave} strokeOpacity="0.4" strokeWidth="0.8" />;
          })}
          <Polygon points={poligono((i) => 4 + ejes[i].valor * 48 * avance)} fill={marca.coral} fillOpacity="0.5" stroke={marca.menta} strokeWidth="2" strokeLinejoin="round" />
        </Svg>
      </View>
      <View style={{ flex: 1, gap: espacio.s }}>
        {ejes.map((e) => (
          <View key={e.nombre} style={{ gap: 3 }} accessible accessibilityLabel={`${e.nombre}: ${Math.round(e.valor * 100)}%`}>
            <Texto tipo="mini" suave numberOfLines={1}>{e.nombre} <Texto tipo="mini" negrita>{Math.round(e.valor * 100)}%</Texto></Texto>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: c.suave }}>
              <View style={{ width: `${e.valor * 100}%`, height: 4, borderRadius: 2, backgroundColor: marca.coral }} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
