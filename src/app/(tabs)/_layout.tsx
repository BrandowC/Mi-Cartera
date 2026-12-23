import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router/js-tabs';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Basicos';
import type { Icono } from '@/components/Boton';
import { useSesion } from '@/hooks/useSesion';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { marca } from '@/theme/theme';

const PESTANAS: { nombre: string; titulo: string; icono: Icono; iconoActivo: Icono }[] = [
  { nombre: 'index', titulo: 'Inicio', icono: 'home-outline', iconoActivo: 'home' },
  { nombre: 'clientes', titulo: 'Clientes', icono: 'people-outline', iconoActivo: 'people' },
  // En la mitad, con la foto y un poco levantado.
  { nombre: 'perfil', titulo: 'Perfil', icono: 'person', iconoActivo: 'person' },
  { nombre: 'prestamos', titulo: 'Préstamos', icono: 'cash-outline', iconoActivo: 'cash' },
  { nombre: 'ajustes', titulo: 'Ajustes', icono: 'settings-outline', iconoActivo: 'settings' },
];

/** Botón redondo del perfil, que sobresale de la barra. */
function IconoPerfil({ activo }: { activo: boolean }) {
  const foto = useStore((s) => s.ajustes.fotoPerfil);
  const nombre = useSesion((s) => s.usuario?.nombre || s.usuario?.correo || '');
  return (
    <View style={{ width: 62, height: 62, borderRadius: 31, marginTop: -30, alignItems: 'center', justifyContent: 'center', backgroundColor: marca.noche, borderWidth: 3, borderColor: activo ? '#FF9C85' : marca.suave, boxShadow: '0 4px 10px rgba(3, 18, 24, 0.45)' }}>
      <Avatar nombre={nombre} foto={foto} tamano={52} />
    </View>
  );
}

export default function BarraPrincipal() {
  const c = useTema();
  const margenes = useSafeAreaInsets();
  // En la PWA del iPhone los íconos bajan un poco hacia la barra de inicio.
  const abajo = Platform.OS === 'web' ? Math.max(margenes.bottom - 14, 4) : Math.max(margenes.bottom, 4);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#FF9C85',
        tabBarInactiveTintColor: marca.suave,
        tabBarHideOnKeyboard: true,
        // El ícono arriba y el nombre debajo, en cualquier tamaño de pantalla.
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 1 },
        tabBarIconStyle: { height: 26 },
        tabBarItemStyle: { paddingVertical: 0 },
        // Barra compacta pegada al borde, como la de WhatsApp.
        tabBarStyle: { height: 60 + abajo, paddingTop: 6, paddingBottom: abajo, borderTopWidth: 0 },
        tabBarBackground: () => (
          <LinearGradient colors={c.degradado} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        ),
        sceneStyle: { backgroundColor: c.fondo },
      }}
    >
      {PESTANAS.map((p) => (
        <Tabs.Screen
          key={p.nombre}
          name={p.nombre}
          options={{
            title: p.titulo,
            tabBarIcon: ({ focused, color }) =>
              p.nombre === 'perfil'
                ? <IconoPerfil activo={focused} />
                : <Ionicons name={focused ? p.iconoActivo : p.icono} size={24} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}
