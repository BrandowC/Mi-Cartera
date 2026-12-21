/** Tres pantallas que explican la app la primera vez. */
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { espacio, marca, radio } from '@/theme/theme';
import { Boton } from './Boton';
import { Ilustracion, type Dibujo } from './EstadoVacio';
import { LogoConNombre } from './Logo';
import { Texto } from './Texto';

const PAGINAS: { dibujo: Dibujo; titulo: string; texto: string }[] = [
  { dibujo: 'clientes', titulo: '1. Guarda tus clientes', texto: 'Registra nombre, cédula y celular. Después puedes llamarlos o escribirles por WhatsApp con un toque.' },
  { dibujo: 'prestamos', titulo: '2. Crea el préstamo', texto: 'Escribe cuánto prestas, el interés y cada cuánto cobras. La app hace las cuentas por ti.' },
  { dibujo: 'cobros', titulo: '3. Cobra y renueva', texto: 'En el inicio ves quién paga. Registra el pago, mira avanzar el cohete y renueva cuando quiera otro préstamo.' },
];

export function Bienvenida() {
  const c = useTema();
  const margenes = useSafeAreaInsets();
  const cambiarAjustes = useStore((s) => s.cambiarAjustes);
  const [pagina, setPagina] = useState(0);
  const actual = PAGINAS[pagina];
  const ultima = pagina === PAGINAS.length - 1;
  const terminar = () => cambiarAjustes({ onboardingVisto: true });

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.fondo }]}>
      <StatusBar style="light" />
      <LinearGradient colors={[marca.noche, marca.medio]} style={{ paddingTop: margenes.top + espacio.l, paddingBottom: espacio.l, alignItems: 'center' }}>
        <LogoConNombre tamano={48} />
      </LinearGradient>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView key={pagina} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: espacio.xl }}>
          <Animated.View entering={FadeInRight.duration(350)} style={{ alignItems: 'center', gap: espacio.l }}>
            <Ilustracion dibujo={actual.dibujo} tamano={200} />
            <Texto tipo="titulo" negrita centrado>{actual.titulo}</Texto>
            <Texto tipo="grande" suave centrado>{actual.texto}</Texto>
          </Animated.View>
        </ScrollView>
        <View style={{ padding: espacio.l, paddingBottom: margenes.bottom + espacio.l, gap: espacio.m }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: espacio.s }}>
            {PAGINAS.map((p, i) => (
              <View key={p.titulo} style={{ width: i === pagina ? 28 : 10, height: 10, borderRadius: radio.completo, backgroundColor: i === pagina ? c.acento : c.borde }} />
            ))}
          </View>
          <Boton titulo={ultima ? 'Empezar' : 'Siguiente'} icono={ultima ? 'checkmark' : 'arrow-forward'} onPress={() => (ultima ? terminar() : setPagina(pagina + 1))} />
          {ultima ? (
            <Boton titulo="Atrás" variante="texto" onPress={() => setPagina(pagina - 1)} />
          ) : (
            <Boton titulo="Saltar" variante="texto" onPress={terminar} />
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
