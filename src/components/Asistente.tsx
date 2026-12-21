/** Asistente paso a paso con barra de progreso. */
import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import Animated, { FadeInRight, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '@/hooks/useTema';
import { espacio, radio } from '@/theme/theme';
import { avisar, mensajeDeError } from '@/utils/dialogos';
import { haptica } from '@/utils/haptica';
import { Boton, type Icono } from './Boton';
import { Encabezado, volver } from './Pantalla';
import { Texto } from './Texto';

interface Props {
  titulo: string;
  paso: number;
  totalPasos: number;
  pregunta: string;
  explicacion?: string;
  children: ReactNode;
  textoSiguiente?: string;
  iconoSiguiente?: Icono;
  onSiguiente: () => void | Promise<void>;
  onAtras: () => void;
}

export function Asistente(p: Props) {
  const c = useTema();
  const margenes = useSafeAreaInsets();
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const progreso = useSharedValue((p.paso + 1) / p.totalPasos);
  const barra = useAnimatedStyle(() => ({ width: `${progreso.value * 100}%` }));

  useEffect(() => {
    progreso.value = withTiming((p.paso + 1) / p.totalPasos, { duration: 350 });
  }, [p.paso, p.totalPasos, progreso]);

  const atras = () => {
    if (enCurso.current) return;
    if (p.paso > 0) p.onAtras();
    else volver();
  };

  const { paso, onAtras } = p;
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
        if (paso === 0) return false;
        onAtras();
        return true;
      });
      return () => suscripcion.remove();
    }, [paso, onAtras]),
  );

  const siguiente = async () => {
    // Evita que un doble toque guarde dos veces.
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    try {
      await p.onSiguiente();
    } catch (e) {
      haptica.error();
      avisar('No se pudo guardar', mensajeDeError(e));
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fondo }}>
      <Stack.Screen options={{ gestureEnabled: p.paso === 0 }} />
      <Encabezado titulo={p.titulo} subtitulo={`Paso ${p.paso + 1} de ${p.totalPasos}`} atras={atras} />
      <View style={{ height: 8, marginHorizontal: espacio.l, marginTop: espacio.m, borderRadius: radio.completo, backgroundColor: c.borde, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 8, backgroundColor: c.acento }, barra]} />
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView key={p.paso} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: espacio.l, paddingBottom: espacio.xxl }}>
          <Animated.View entering={FadeInRight.duration(300)} style={{ gap: espacio.l }}>
            <View style={{ gap: espacio.xs }}>
              <Texto tipo="titulo" negrita>{p.pregunta}</Texto>
              {p.explicacion ? <Texto suave>{p.explicacion}</Texto> : null}
            </View>
            {p.children}
          </Animated.View>
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: espacio.m, padding: espacio.l, paddingBottom: espacio.l + margenes.bottom }}>
          {p.paso > 0 ? <Boton titulo="Atrás" variante="secundario" onPress={atras} /> : null}
          <Boton
            titulo={p.textoSiguiente ?? 'Siguiente'}
            icono={p.iconoSiguiente ?? 'arrow-forward'}
            cargando={ocupado}
            onPress={siguiente}
            style={{ flex: 1 }}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
