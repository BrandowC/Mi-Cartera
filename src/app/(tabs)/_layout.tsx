import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router/js-tabs';
import { Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Icono } from '@/components/Boton';
import { useTema } from '@/hooks/useTema';
import { marca } from '@/theme/theme';

const PESTANAS: { nombre: string; titulo: string; icono: Icono; iconoActivo: Icono }[] = [
  { nombre: 'index', titulo: 'Inicio', icono: 'home-outline', iconoActivo: 'home' },
  { nombre: 'clientes', titulo: 'Clientes', icono: 'people-outline', iconoActivo: 'people' },
  { nombre: 'prestamos', titulo: 'Préstamos', icono: 'cash-outline', iconoActivo: 'cash' },
  { nombre: 'ajustes', titulo: 'Ajustes', icono: 'settings-outline', iconoActivo: 'settings' },
];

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
        tabBarStyle: { height: 54 + abajo, paddingTop: 6, paddingBottom: abajo, borderTopWidth: 0 },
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
            tabBarIcon: ({ focused, color }) => <Ionicons name={focused ? p.iconoActivo : p.icono} size={24} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}
