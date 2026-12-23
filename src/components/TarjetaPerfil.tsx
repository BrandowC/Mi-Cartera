import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';
import { useTema } from '@/hooks/useTema';
import { espacio, marca, radio } from '@/theme/theme';
import { Avatar } from './Basicos';
import { Texto } from './Texto';

interface FilaProps {
  emoji: string;
  titulo: string;
  /** Color del círculo del emoji. */
  color: string;
  peligro?: boolean;
  onPress: () => void;
}

function Fila({ emoji, titulo, color, peligro, onPress }: FilaProps) {
  const c = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.m,
        minHeight: 56,
        paddingHorizontal: espacio.l,
        backgroundColor: pressed ? c.suave : 'transparent',
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 20 }}>{emoji}</Text>
      </View>
      <Texto negrita color={peligro ? c.rojo : undefined} style={{ flex: 1 }}>{titulo}</Texto>
      <Ionicons name="chevron-forward" size={20} color={c.textoSuave} />
    </Pressable>
  );
}

interface Props {
  nombre: string;
  correo: string;
  foto?: string;
  onNombre: () => void;
  onClave: () => void;
  onSalir: () => void;
  onEliminar: () => void;
}

/** Perfil de la cuenta: foto con inicial, nombre, correo y acciones con colores. */
export function TarjetaPerfil({ nombre, correo, foto, onNombre, onClave, onSalir, onEliminar }: Props) {
  const c = useTema();
  const linea = <View style={{ height: 1, backgroundColor: c.borde, marginLeft: 72 }} />;
  return (
    <View style={{ borderRadius: radio.l, overflow: 'hidden', backgroundColor: c.tarjeta, borderWidth: 1, borderColor: c.borde }}>
      <LinearGradient colors={[marca.medio, marca.menta]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 76 }} />
      <View style={{ alignItems: 'center', marginTop: -48, paddingHorizontal: espacio.l, paddingBottom: espacio.l, gap: 2 }}>
        <View style={{ padding: 4, borderRadius: 56, backgroundColor: c.tarjeta }}>
          <Avatar nombre={nombre || correo} foto={foto} tamano={96} />
        </View>
        <Texto tipo="titulo" negrita style={{ marginTop: espacio.s }}>{nombre || 'Tu cuenta'}</Texto>
        <Texto suave>{correo}</Texto>
      </View>
      {linea}
      <Fila emoji="✏️" titulo="Cambiar mi nombre" color="#BDF3E8" onPress={onNombre} />
      {linea}
      <Fila emoji="🔑" titulo="Cambiar contraseña" color="#FFE8A8" onPress={onClave} />
      {linea}
      <Fila emoji="👋" titulo="Cerrar sesión" color="#FFD0C7" onPress={onSalir} />
      {linea}
      <Fila emoji="🗑️" titulo="Eliminar mi cuenta" color="#F7C6D4" peligro onPress={onEliminar} />
    </View>
  );
}
