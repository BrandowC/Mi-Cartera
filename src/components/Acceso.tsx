/** Entrar, crear cuenta y recuperar la contraseña. */
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSesion } from '@/hooks/useSesion';
import { espacio, letra, marca, radio } from '@/theme/theme';
import { mensajeDeError } from '@/utils/dialogos';
import { soloDigitos } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import { Boton, type Icono } from './Boton';
import { FondoVideo } from './FondoVideo';
import { Logo, NOMBRE_APP } from './Logo';
import { Texto } from './Texto';

type Modo = 'entrar' | 'registro' | 'olvide' | 'codigo';

const TITULOS: Record<Modo, string> = {
  entrar: 'Bienvenido',
  registro: 'Crear cuenta',
  olvide: 'Recuperar contraseña',
  codigo: 'Revisa tu correo',
};

export const correoCompleto = (correo: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim());
export const claveSegura = (clave: string) => clave.length >= 8 && /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(clave) && /\d/.test(clave);
export const REGLA_CLAVE = 'Mínimo 8 caracteres, con letras y números.';

/** Campo transparente con ícono y línea, sobre el fondo oscuro. */
function CampoAcceso({ icono, secreto, ...resto }: TextInputProps & { icono: Icono; secreto?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [enfocado, setEnfocado] = useState(false);
  return (
    <Animated.View entering={FadeInDown.duration(350)} layout={LinearTransition}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: 56, paddingHorizontal: espacio.m, borderRadius: radio.m, borderWidth: 1.5, borderColor: enfocado ? marca.durazno : 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.07)' }}>
        <Ionicons name={icono} size={22} color={marca.durazno} />
        <TextInput
          accessibilityLabel={resto.placeholder}
          placeholderTextColor={marca.suave}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={secreto && !visible}
          {...resto}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setEnfocado(false)}
          style={{ flex: 1, minWidth: 0, color: '#FFFFFF', fontSize: letra.normal, paddingVertical: espacio.m }}
        />
        {secreto ? (
          <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Ocultar contraseña' : 'Ver contraseña'} onPress={() => setVisible(!visible)} style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={visible ? 'eye-off' : 'eye'} size={22} color={marca.suave} />
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

function Enlace({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center' }}>
      <Texto tipo="pequena" negrita color={marca.durazno} centrado>{texto}</Texto>
    </Pressable>
  );
}

/** El logo de la app dentro de un círculo grande, sobre el borde de la tarjeta. */
function IconoCuenta() {
  return (
    <View style={{ width: 108, height: 108, borderRadius: 54, alignItems: 'center', justifyContent: 'center', backgroundColor: marca.noche, borderWidth: 2, borderColor: 'rgba(255, 176, 138, 0.6)' }}>
      <Logo tamano={100} />
    </View>
  );
}

export function Acceso() {
  const margenes = useSafeAreaInsets();
  const sesion = useSesion();
  const [modo, setModo] = useState<Modo>('entrar');
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState(sesion.correoRecordado);
  const [clave, setClave] = useState('');
  const [repetir, setRepetir] = useState('');
  const [codigo, setCodigo] = useState('');
  const [recordar, setRecordar] = useState(true);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const conCorreo = correoCompleto(correo);

  const ir = (nuevo: Modo) => {
    setModo(nuevo);
    setNombre('');
    setClave('');
    setRepetir('');
    setCodigo('');
    setError('');
  };
  const escribir = (cambiar: (v: string) => void) => (valor: string) => {
    cambiar(valor);
    setError('');
  };

  const validar = (): string => {
    if (modo === 'registro' && nombre.trim().length < 2) return 'Escribe tu nombre.';
    if (!conCorreo) return 'Escribe tu correo completo.';
    if (modo === 'entrar' && !clave) return 'Escribe tu contraseña.';
    if (modo === 'codigo' && codigo.length !== 6) return 'Escribe el código de 6 números.';
    if (modo === 'registro' || modo === 'codigo') {
      if (!claveSegura(clave)) return REGLA_CLAVE;
      if (clave !== repetir) return 'Las dos contraseñas no son iguales.';
    }
    return '';
  };

  const enviar = async () => {
    if (ocupado) return;
    const problema = validar();
    if (problema) {
      haptica.error();
      setError(problema);
      return;
    }
    setOcupado(true);
    setError('');
    const destino = correo.trim().toLowerCase();
    try {
      if (modo === 'entrar') await sesion.entrar(destino, clave, recordar);
      else if (modo === 'registro') await sesion.registrar(nombre.trim(), destino, clave);
      else if (modo === 'codigo') await sesion.restablecer(destino, codigo, clave);
      else {
        await sesion.pedirCodigo(destino);
        ir('codigo');
      }
      haptica.exito();
    } catch (e) {
      haptica.error();
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const textoBoton = { entrar: 'Entrar', registro: 'Crear cuenta', olvide: 'Enviar código', codigo: 'Cambiar contraseña' }[modo];
  const pideClaveNueva = modo === 'registro' || modo === 'codigo';

  return (
    <View style={{ flex: 1, backgroundColor: marca.noche }}>
      <FondoVideo />
      <StatusBar style="light" />
      {/* Capa que opaca la imagen para que el formulario se lea bien. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8, 30, 40, 0.2)' }]} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1,
            // En la web el formulario va arriba: así el teclado no lo tapa ni obliga a mover la pantalla.
            justifyContent: Platform.OS === 'web' ? 'flex-start' : 'center', padding: espacio.xl, paddingTop: margenes.top + espacio.xl, paddingBottom: margenes.bottom + espacio.xl, gap: espacio.l }}
        >
          <Texto negrita color="#FFFFFF" centrado style={{ fontSize: 34 }}>{NOMBRE_APP}</Texto>
          <Animated.View entering={FadeInDown.duration(450)} style={{ width: '100%', maxWidth: 420, alignSelf: 'center' }}>
            <View style={{ alignItems: 'center', zIndex: 1, marginBottom: -52 }}>
              <IconoCuenta />
            </View>
            <View style={{ backgroundColor: 'rgba(14, 44, 56, 0.78)', borderRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', padding: espacio.xl, paddingTop: 68, gap: espacio.m }}>
              <Texto tipo="titulo" negrita color="#FFFFFF" centrado accessibilityRole="header">{TITULOS[modo]}</Texto>
              {modo === 'olvide' ? <Texto tipo="pequena" color={marca.suave} centrado>Escribe tu correo y te enviamos un código de 6 números para crear una contraseña nueva.</Texto> : null}
              {modo === 'codigo' ? <Texto tipo="pequena" color={marca.suave} centrado>Si {correo.trim()} tiene cuenta, te enviamos un código de 6 números. Revisa también la carpeta de spam. Vence en 15 minutos.</Texto> : null}

              {modo === 'registro' ? (
                <CampoAcceso icono="person-outline" placeholder="Tu nombre" autoCapitalize="words" autoComplete="given-name" textContentType="givenName" maxLength={40} value={nombre} onChangeText={escribir(setNombre)} />
              ) : null}
              {modo !== 'codigo' ? (
                <CampoAcceso icono="mail" placeholder="Correo" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" value={correo} onChangeText={escribir(setCorreo)} onSubmitEditing={modo === 'olvide' ? enviar : undefined} />
              ) : (
                <CampoAcceso icono="keypad" placeholder="Código de 6 números" keyboardType="number-pad" autoComplete="one-time-code" value={codigo} onChangeText={escribir((v) => setCodigo(soloDigitos(v).slice(0, 6)))} />
              )}

              {/* La contraseña aparece apenas el correo está completo. */}
              {modo !== 'olvide' && conCorreo ? (
                <CampoAcceso
                  icono="lock-closed"
                  secreto
                  placeholder={modo === 'codigo' ? 'Contraseña nueva' : 'Contraseña'}
                  autoComplete={pideClaveNueva ? 'new-password' : 'current-password'}
                  value={clave}
                  onChangeText={escribir(setClave)}
                  onSubmitEditing={modo === 'entrar' ? enviar : undefined}
                />
              ) : null}
              {pideClaveNueva && conCorreo && clave ? (
                <>
                  <CampoAcceso icono="lock-closed" secreto placeholder="Repite la contraseña" autoComplete="new-password" value={repetir} onChangeText={escribir(setRepetir)} onSubmitEditing={enviar} />
                  <Texto tipo="mini" color={claveSegura(clave) ? '#7FE0B0' : marca.suave}>{claveSegura(clave) ? '✓ ' : ''}{REGLA_CLAVE}</Texto>
                </>
              ) : null}

              {modo === 'entrar' ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: espacio.s }}>
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: recordar }} onPress={() => setRecordar(!recordar)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48 }}>
                    <Ionicons name={recordar ? 'checkbox' : 'square-outline'} size={22} color={marca.durazno} />
                    <Texto tipo="pequena" color="#FFFFFF">Recordarme</Texto>
                  </Pressable>
                  <Enlace texto="¿Olvidaste tu contraseña?" onPress={() => ir('olvide')} />
                </View>
              ) : null}

              {error ? (
                <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: espacio.s, backgroundColor: 'rgba(255, 111, 140, 0.18)', borderRadius: radio.m, padding: espacio.m }}>
                  <Ionicons name="alert-circle" size={20} color="#FF9DB8" />
                  <Texto tipo="pequena" color="#FFD6E1" style={{ flex: 1 }}>{error}</Texto>
                </View>
              ) : null}

              <Boton titulo={textoBoton} icono={modo === 'olvide' ? 'send' : 'arrow-forward'} cargando={ocupado} onPress={enviar} />

              {modo === 'entrar' ? <Enlace texto="¿No tienes cuenta? Regístrate" onPress={() => ir('registro')} /> : null}
              {modo === 'codigo' ? <Enlace texto="No me llegó: pedir otro" onPress={() => ir('olvide')} /> : null}
              {modo !== 'entrar' ? <Enlace texto="Volver a iniciar sesión" onPress={() => ir('entrar')} /> : null}
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
