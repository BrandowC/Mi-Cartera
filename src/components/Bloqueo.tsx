import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useStore } from '@/hooks/useStore';
import { espacio, marca } from '@/theme/theme';
import { haptica } from '@/utils/haptica';
import { pedirBiometria, verificarPin } from '@/utils/seguridad';
import { Boton } from './Boton';
import { LogoConNombre } from './Logo';
import { LARGO_PIN, TecladoPin } from './TecladoPin';
import { Texto } from './Texto';

const INTENTOS = 5;
const ESPERA = 30;

export function Bloqueo({ onAbrir, onOlvide }: { onAbrir: () => void; onOlvide: () => void }) {
  const biometria = useStore((s) => s.ajustes.biometria);
  const [pin, setPin] = useState('');
  const [fallos, setFallos] = useState(0);
  const [espera, setEspera] = useState(0);
  const [error, setError] = useState('');

  const conHuella = useCallback(async () => {
    try {
      if (await pedirBiometria()) onAbrir();
    } catch (e) {
      console.warn(e);
    }
  }, [onAbrir]);

  useEffect(() => {
    // En iPhone puede que no se abra solo: queda el botón "Usar huella o Face ID".
    if (biometria) conHuella();
  }, [biometria, conHuella]);

  useEffect(() => {
    if (espera <= 0) return;
    const reloj = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(reloj);
  }, [espera]);

  const escribir = async (nuevo: string) => {
    if (espera > 0 || pin.length >= LARGO_PIN) return;
    setPin(nuevo);
    setError('');
    if (nuevo.length < LARGO_PIN) return;
    if (await verificarPin(nuevo)) {
      haptica.exito();
      onAbrir();
      return;
    }
    haptica.error();
    setPin('');
    const total = fallos + 1;
    if (total >= INTENTOS) {
      setFallos(0);
      setEspera(ESPERA);
    } else {
      setFallos(total);
      setError('PIN incorrecto. Inténtalo otra vez.');
    }
  };

  return (
    <LinearGradient colors={[marca.noche, marca.medio]} style={StyleSheet.absoluteFill}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: espacio.xl, padding: espacio.xl }}>
        <LogoConNombre tamano={60} />
        <Texto tipo="grande" color="#FFFFFF" centrado>
          {espera > 0 ? `Espera ${espera} segundos para volver a intentar.` : 'Escribe tu PIN'}
        </Texto>
        <TecladoPin pin={pin} onChange={escribir} />
        <Texto color="#FFD2D4" centrado style={{ minHeight: 24 }}>{error}</Texto>
        {biometria ? <Boton titulo="Usar huella o Face ID" icono="finger-print" variante="secundario" onPress={conHuella} /> : null}
        <Pressable accessibilityRole="button" onPress={onOlvide} style={{ minHeight: 48, justifyContent: 'center' }}>
          <Texto negrita color={marca.durazno}>Olvidé mi PIN: entrar con contraseña</Texto>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  );
}
