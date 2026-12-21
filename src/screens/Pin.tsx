import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Boton } from '@/components/Boton';
import { volver } from '@/components/Pantalla';
import { LARGO_PIN, TecladoPin } from '@/components/TecladoPin';
import { Texto } from '@/components/Texto';
import { useAviso } from '@/hooks/useAviso';
import { useStore } from '@/hooks/useStore';
import { espacio, marca } from '@/theme/theme';
import { avisar, mensajeDeError } from '@/utils/dialogos';
import { haptica } from '@/utils/haptica';
import { borrarPin, guardarPin, verificarPin } from '@/utils/seguridad';

type Etapa = 'actual' | 'nuevo' | 'repetir';

export default function Pin() {
  const { modo = 'crear' } = useLocalSearchParams<{ modo?: 'crear' | 'cambiar' | 'quitar' }>();
  const cambiarAjustes = useStore((s) => s.cambiarAjustes);
  const mostrar = useAviso((s) => s.mostrar);
  const [etapa, setEtapa] = useState<Etapa>(modo === 'crear' ? 'nuevo' : 'actual');
  const [pin, setPin] = useState('');
  const [primero, setPrimero] = useState('');
  const [error, setError] = useState('');

  const fallar = (mensaje: string) => {
    haptica.error();
    setError(mensaje);
    setPin('');
  };

  const escribir = async (nuevo: string) => {
    setPin(nuevo);
    setError('');
    if (nuevo.length < LARGO_PIN) return;
    try {
      if (etapa === 'actual') {
        if (!(await verificarPin(nuevo))) return fallar('PIN incorrecto.');
        if (modo === 'quitar') {
          await borrarPin();
          await cambiarAjustes({ bloqueo: false, biometria: false });
          volver();
          mostrar('Bloqueo desactivado');
          return;
        }
        setPin('');
        setEtapa('nuevo');
      } else if (etapa === 'nuevo') {
        setPrimero(nuevo);
        setPin('');
        setEtapa('repetir');
      } else {
        if (nuevo !== primero) {
          setEtapa('nuevo');
          return fallar('Los dos PIN no son iguales. Empieza otra vez.');
        }
        await guardarPin(nuevo);
        await cambiarAjustes({ bloqueo: true });
        haptica.exito();
        volver();
        mostrar('PIN guardado. No lo olvides.');
      }
    } catch (e) {
      setPin('');
      avisar('No se pudo guardar el PIN', mensajeDeError(e));
    }
  };

  const titulos: Record<Etapa, string> = {
    actual: 'Escribe tu PIN actual',
    nuevo: 'Crea un PIN de 4 números',
    repetir: 'Escríbelo otra vez',
  };

  return (
    <LinearGradient colors={[marca.noche, marca.medio]} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: espacio.xl, padding: espacio.xl }}>
        <Texto tipo="titulo" negrita color="#FFFFFF" centrado>{titulos[etapa]}</Texto>
        {etapa === 'nuevo' ? (
          <Texto color={marca.durazno} centrado>Si lo olvidas, podrás entrar otra vez con tu correo y contraseña.</Texto>
        ) : null}
        <TecladoPin pin={pin} onChange={escribir} />
        <Texto color="#FFD2D4" centrado style={{ minHeight: 24 }}>{error}</Texto>
        <Boton variante="secundario" titulo="Cancelar" onPress={volver} />
      </ScrollView>
    </LinearGradient>
  );
}
