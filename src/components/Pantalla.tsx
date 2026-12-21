import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { espacio, marca } from '@/theme/theme';
import { BotonTema } from './BotonTema';
import { LogoConNombre, Logo } from './Logo';
import { Texto } from './Texto';

export function volver() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

interface EncabezadoProps {
  titulo?: string;
  subtitulo?: string;
  atras?: boolean | (() => void);
  marca?: boolean;
  derecha?: ReactNode;
}

export function Encabezado({ titulo, subtitulo, atras, marca: conMarca, derecha }: EncabezadoProps) {
  const c = useTema();
  const margenes = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={c.degradado}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        paddingTop: margenes.top + espacio.m,
        paddingBottom: espacio.l,
        paddingHorizontal: espacio.l,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        gap: espacio.s,
      }}
    >
      <StatusBar style="light" />
      {conMarca && <LogoConNombre tamano={44} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: 48 }}>
        {atras ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={typeof atras === 'function' ? atras : volver}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </Pressable>
        ) : null}
        <View style={{ flex: 1, alignItems: conMarca ? 'center' : 'flex-start' }}>
          {titulo ? <Texto tipo={conMarca ? 'grande' : 'titulo'} negrita color="#FFFFFF" accessibilityRole="header">{titulo}</Texto> : null}
          {subtitulo ? <Texto tipo="pequena" color={marca.durazno}>{subtitulo}</Texto> : null}
        </View>
        {derecha ?? (conMarca ? null : (
          <>
            <BotonTema />
            <Logo tamano={36} />
          </>
        ))}
      </View>
      {conMarca && !derecha ? (
        <View style={{ position: 'absolute', top: margenes.top + espacio.m, right: espacio.l }}>
          <BotonTema />
        </View>
      ) : null}
    </LinearGradient>
  );
}

interface PantallaProps extends EncabezadoProps {
  children: ReactNode;
  /** Botón flotante u otro contenido fijo encima de la pantalla. */
  flotante?: ReactNode;
}

export function Pantalla({ children, flotante, ...encabezado }: PantallaProps) {
  const c = useTema();
  const margenes = useSafeAreaInsets();
  const recargar = useStore((s) => s.recargar);
  const [refrescando, setRefrescando] = useState(false);

  const refrescar = async () => {
    setRefrescando(true);
    try {
      await recargar();
    } finally {
      setRefrescando(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fondo }}>
      <Encabezado {...encabezado} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: espacio.l, gap: espacio.m, paddingBottom: (flotante ? 110 : espacio.xxl) + margenes.bottom }}
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={c.acento} colors={[c.acento]} />}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      {flotante}
    </View>
  );
}
