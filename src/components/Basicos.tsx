/** Piezas pequeñas: avatar, insignias, filas de datos, buscador y botón flotante. */
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '@/hooks/useTema';
import { SOBRE_CORAL, TOQUE_MINIMO, degradadoCoral, espacio, letra, radio, type Colores } from '@/theme/theme';
import { iniciales } from '@/utils/formato';
import { uriDeFoto } from '@/utils/fotos';
import { haptica } from '@/utils/haptica';
import type { Icono } from './Boton';
import { Texto } from './Texto';

export function Avatar({ nombre, foto, tamano = 52 }: { nombre: string; foto?: string; tamano?: number }) {
  const c = useTema();
  const estilo = { width: tamano, height: tamano, borderRadius: tamano / 2 };
  const uri = foto ? uriDeFoto(foto) : '';
  if (uri) return <Image source={{ uri }} style={[estilo, { backgroundColor: c.suave }]} accessibilityLabel={`Foto de ${nombre}`} />;
  return (
    <View style={[estilo, { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
      <LinearGradient colors={degradadoCoral} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Texto negrita color={SOBRE_CORAL} style={{ fontSize: tamano * 0.38 }}>{iniciales(nombre)}</Texto>
    </View>
  );
}

export type Tono = 'verde' | 'amarillo' | 'rojo' | 'neutro';

function colorDe(c: Colores, tono: Tono) {
  return {
    verde: [c.verdeFondo, c.verde],
    amarillo: [c.amarilloFondo, c.amarillo],
    rojo: [c.rojoFondo, c.rojo],
    neutro: [c.suave, c.texto],
  }[tono];
}

export const ESTADOS: Record<string, { texto: string; tono: Tono; icono: Icono }> = {
  aldia: { texto: 'Al día', tono: 'verde', icono: 'checkmark-circle' },
  porvencer: { texto: 'Por vencer', tono: 'amarillo', icono: 'time' },
  mora: { texto: 'En mora', tono: 'rojo', icono: 'alert-circle' },
  pagado: { texto: 'Pagado', tono: 'verde', icono: 'checkmark-done' },
  renovado: { texto: 'Renovado', tono: 'neutro', icono: 'refresh' },
  sinprestamos: { texto: 'Sin préstamos', tono: 'neutro', icono: 'person' },
  pagada: { texto: 'Pagada', tono: 'verde', icono: 'checkmark-circle' },
  vencida: { texto: 'Vencida', tono: 'rojo', icono: 'alert-circle' },
  hoy: { texto: 'Hoy', tono: 'amarillo', icono: 'today' },
  parcial: { texto: 'Abonada', tono: 'amarillo', icono: 'contrast' },
  pendiente: { texto: 'Pendiente', tono: 'neutro', icono: 'ellipse-outline' },
};

export function Insignia({ estado, texto }: { estado: keyof typeof ESTADOS; texto?: string }) {
  const c = useTema();
  const info = ESTADOS[estado];
  const [fondo, color] = colorDe(c, info.tono);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: fondo, borderRadius: radio.completo, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Ionicons name={info.icono} size={15} color={color} />
      <Texto tipo="mini" negrita color={color}>{texto ?? info.texto}</Texto>
    </View>
  );
}

export function Aviso({ tono, texto, icono = 'information-circle' }: { tono: Tono; texto: string; icono?: Icono }) {
  const c = useTema();
  const [fondo, color] = colorDe(c, tono);
  return (
    <View style={{ flexDirection: 'row', gap: espacio.s, backgroundColor: fondo, borderRadius: radio.m, padding: espacio.m }}>
      <Ionicons name={icono} size={22} color={color} />
      <Texto tipo="pequena" color={color} style={{ flex: 1 }}>{texto}</Texto>
    </View>
  );
}

export function Dato({ etiqueta, valor, fuerte, color }: { etiqueta: string; valor: string; fuerte?: boolean; color?: string }) {
  const c = useTema();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: espacio.m, paddingVertical: espacio.s, borderBottomWidth: 1, borderBottomColor: c.suave }}>
      <Texto suave style={{ flexShrink: 1 }}>{etiqueta}</Texto>
      <Texto tipo={fuerte ? 'grande' : 'normal'} negrita color={color} style={{ flexShrink: 1, textAlign: 'right' }}>{valor}</Texto>
    </View>
  );
}

export function Seccion({ titulo }: { titulo: string }) {
  return <Texto tipo="grande" negrita accessibilityRole="header" style={{ marginTop: espacio.s }}>{titulo}</Texto>;
}

export function Buscador({ valor, onChange, texto }: { valor: string; onChange: (v: string) => void; texto: string }) {
  const c = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s, minHeight: TOQUE_MINIMO, paddingHorizontal: espacio.l, borderRadius: radio.completo, borderWidth: 1.5, borderColor: c.borde, backgroundColor: c.campo }}>
      <Ionicons name="search" size={22} color={c.acento} />
      <TextInput
        accessibilityLabel={texto}
        placeholder={texto}
        placeholderTextColor={c.textoSuave}
        value={valor}
        onChangeText={onChange}
        style={{ flex: 1, minWidth: 0, color: c.texto, fontSize: letra.normal, paddingVertical: espacio.m }}
      />
      {valor ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => onChange('')} style={{ width: 40, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close-circle" size={22} color={c.textoSuave} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function BotonFlotante({ titulo, onPress, sobreBarra, pequeno }: {
  titulo: string;
  onPress: () => void;
  sobreBarra?: boolean;
  pequeno?: boolean;
}) {
  const margenes = useSafeAreaInsets();
  return (
    <Animated.View entering={ZoomIn.delay(200)} style={{ position: 'absolute', right: espacio.l, bottom: espacio.l + (sobreBarra ? 0 : margenes.bottom) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={titulo}
        onPress={() => {
          haptica.toque();
          onPress();
        }}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: pequeno ? espacio.xs : espacio.s,
          height: pequeno ? 48 : 64,
          paddingHorizontal: pequeno ? espacio.l : espacio.xl,
          borderRadius: radio.completo,
          overflow: 'hidden',
          opacity: pressed ? 0.85 : 1,
          boxShadow: '0 6px 14px rgba(3, 18, 24, 0.4)',
        })}
      >
        <LinearGradient colors={degradadoCoral} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Ionicons name="add" size={pequeno ? 20 : 28} color={SOBRE_CORAL} />
        <Texto tipo={pequeno ? 'pequena' : 'normal'} negrita color={SOBRE_CORAL}>{titulo}</Texto>
      </Pressable>
    </Animated.View>
  );
}
