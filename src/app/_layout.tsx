import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { sufijoDeCuenta } from '@/auth/cuentaLocal';
import { Acceso } from '@/components/Acceso';
import { Bienvenida } from '@/components/Bienvenida';
import { Bloqueo } from '@/components/Bloqueo';
import { Boton } from '@/components/Boton';
import { Logo } from '@/components/Logo';
import { Notificacion } from '@/components/Notificacion';
import { Texto } from '@/components/Texto';
import { usarBase } from '@/db/database';
import { useAviso } from '@/hooks/useAviso';
import { useResumenFondos, useResumenes } from '@/hooks/useResumenes';
import { useSesion } from '@/hooks/useSesion';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { espacio, marca } from '@/theme/theme';
import { hoyISO } from '@/utils/fechas';
import { configurarNotificaciones, programarRecordatorios } from '@/utils/recordatorios';
import { borrarPin, hayPin, usarPinDeCuenta } from '@/utils/seguridad';

/** Tiempo fuera de la app antes de volver a pedir el PIN (da margen para la cámara o compartir). */
const GRACIA_MS = 60_000;

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configurarNotificaciones();

/** Abre los datos de la cuenta que entró. */
async function abrirDatos(correo: string) {
  const sufijo = await sufijoDeCuenta(correo);
  usarPinDeCuenta(sufijo);
  await usarBase(sufijo);
  await useStore.getState().iniciar();
}

export default function Raiz() {
  const c = useTema();
  const sesion = useSesion((s) => s.estado);
  const correo = useSesion((s) => s.usuario?.correo);
  const listo = useStore((s) => s.listo);
  const error = useStore((s) => s.error);
  const ajustes = useStore((s) => s.ajustes);
  const hoy = useStore((s) => s.hoy);
  const resumenes = useResumenes();
  const fondos = useResumenFondos();
  const [bloqueada, setBloqueada] = useState<boolean | null>(null);
  const salida = useRef(0);

  const cargarDatos = useCallback(() => {
    if (correo) {
      abrirDatos(correo).catch((e) => {
        console.error(e);
        useStore.setState({ error: 'No pudimos abrir tus datos. Cierra la app y vuelve a abrirla.' });
      });
    }
  }, [correo]);

  useEffect(() => {
    useSesion.getState().iniciar();
  }, []);

  useEffect(() => {
    if (sesion === 'dentro') cargarDatos();
    if (sesion === 'fuera') {
      useStore.getState().reiniciar();
      useAviso.getState().cerrar();
      // Sin sesión no deben llegar avisos con cifras.
      programarRecordatorios([], hoyISO(), false, 0);
    }
  }, [sesion, cargarDatos]);

  // Al cerrar sesión se vuelve a revisar el PIN la próxima vez.
  const [sesionAnterior, setSesionAnterior] = useState(sesion);
  if (sesion !== sesionAnterior) {
    setSesionAnterior(sesion);
    setBloqueada(null);
  }

  useEffect(() => {
    if (sesion !== 'cargando' && (sesion === 'fuera' || listo || error)) SplashScreen.hideAsync().catch(() => undefined);
  }, [sesion, listo, error]);

  // Al abrir: se bloquea solo si hay un PIN guardado y no acaba de escribir la contraseña.
  useEffect(() => {
    if (sesion !== 'dentro' || !listo || bloqueada !== null) return;
    const revisar = async () => {
      if (!useStore.getState().ajustes.bloqueo) return false;
      const existe = await hayPin();
      if (!existe) await useStore.getState().cambiarAjustes({ bloqueo: false, biometria: false });
      return existe;
    };
    revisar()
      .then(setBloqueada)
      .catch(() => setBloqueada(true));
  }, [sesion, listo, bloqueada]);

  useEffect(() => {
    const revisarDia = () => {
      const estado = useStore.getState();
      if (estado.listo && estado.hoy !== hoyISO()) estado.recargar().catch(console.warn);
    };
    // La fecha del inicio cambia sola a medianoche, aunque la app siga abierta.
    const reloj = setInterval(revisarDia, 30_000);
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') salida.current = Date.now();
      if (estado !== 'active' || !useStore.getState().listo) return;
      if (salida.current && Date.now() - salida.current > GRACIA_MS && useStore.getState().ajustes.bloqueo) {
        setBloqueada(true);
      }
      salida.current = 0;
      revisarDia();
    });
    return () => {
      clearInterval(reloj);
      suscripcion.remove();
    };
  }, []);

  useEffect(() => {
    if (!bloqueada || Platform.OS === 'web') return;
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => suscripcion.remove();
  }, [bloqueada]);

  useEffect(() => {
    if (listo) programarRecordatorios(resumenes, hoy, ajustes.recordatorios, ajustes.horaRecordatorio, fondos);
  }, [listo, resumenes, fondos, hoy, ajustes.recordatorios, ajustes.horaRecordatorio]);

  const abrir = useCallback(() => setBloqueada(false), []);
  const olvidePin = useCallback(async () => {
    // El PIN se quita porque para volver a entrar se exige la contraseña.
    await borrarPin();
    await useStore.getState().cambiarAjustes({ bloqueo: false, biometria: false });
    await useSesion.getState().salir();
  }, []);

  const cargando = sesion === 'cargando' || (sesion === 'dentro' && (!listo || bloqueada === null));
  const tapada = bloqueada === true || !ajustes.onboardingVisto;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {cargando ? (
          <View style={{ flex: 1, backgroundColor: marca.noche, alignItems: 'center', justifyContent: 'center', gap: espacio.l, padding: espacio.xl }}>
            <StatusBar style="light" />
            <Logo tamano={120} />
            {error ? (
              <>
                <Texto color="#FFFFFF" centrado>{error}</Texto>
                <Boton variante="secundario" titulo="Intentar otra vez" onPress={cargarDatos} />
              </>
            ) : null}
          </View>
        ) : sesion === 'fuera' ? (
          <Acceso />
        ) : (
          <View style={{ flex: 1, backgroundColor: c.fondo }}>
            <View
              style={{ flex: 1 }}
              accessibilityElementsHidden={tapada}
              importantForAccessibility={tapada ? 'no-hide-descendants' : 'auto'}
            >
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fondo } }} />
            </View>
            <Notificacion />
            {!ajustes.onboardingVisto ? <Bienvenida /> : null}
            {bloqueada ? <Bloqueo onAbrir={abrir} onOlvide={olvidePin} /> : null}
          </View>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
