/** Cambiar la contraseña o eliminar la cuenta. */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { claveSegura, REGLA_CLAVE } from '@/components/Acceso';
import { Aviso } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import { Campo } from '@/components/Campos';
import { Pantalla, volver } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { useAviso } from '@/hooks/useAviso';
import { useSesion } from '@/hooks/useSesion';
import { confirmar, mensajeDeError } from '@/utils/dialogos';
import { haptica } from '@/utils/haptica';

export default function Cuenta() {
  const { modo } = useLocalSearchParams<{ modo?: 'clave' | 'eliminar' | 'nombre' }>();
  const eliminar = modo === 'eliminar';
  const soloNombre = modo === 'nombre';
  const sesion = useSesion();
  const mostrar = useAviso((s) => s.mostrar);
  const [nombre, setNombre] = useState(sesion.usuario?.nombre ?? '');
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const guardarNombre = async () => {
    if (nombre.trim().length < 2) return setError('Escribe tu nombre (mínimo 2 letras).');
    setOcupado(true);
    setError('');
    try {
      await sesion.cambiarNombre(nombre.trim());
      haptica.exito();
      volver();
      mostrar('Nombre guardado');
    } catch (e) {
      haptica.error();
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const guardar = async () => {
    const problema = !actual
      ? 'Escribe tu contraseña actual.'
      : !eliminar && !claveSegura(nueva)
        ? REGLA_CLAVE
        : !eliminar && nueva !== repetir
          ? 'Las dos contraseñas nuevas no son iguales.'
          : '';
    if (problema) return setError(problema);
    if (eliminar && !(await confirmar('¿Eliminar tu cuenta?', 'No podrás volver a entrar con este correo.', 'Sí, eliminar', true))) return;
    setOcupado(true);
    setError('');
    try {
      if (eliminar) {
        await sesion.eliminarCuenta(actual);
      } else {
        await sesion.cambiarClave(actual, nueva);
        haptica.exito();
        volver();
        mostrar('Contraseña cambiada');
      }
    } catch (e) {
      haptica.error();
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const campo = (etiqueta: string, valor: string, cambiar: (v: string) => void) => (
    <Campo
      etiqueta={etiqueta}
      secureTextEntry
      autoCapitalize="none"
      autoCorrect={false}
      value={valor}
      onChangeText={(v) => {
        cambiar(v);
        setError('');
      }}
    />
  );

  if (soloNombre) {
    return (
      <Pantalla titulo="Mi nombre" subtitulo="Se usa en el saludo del inicio" atras>
        <Tarjeta>
          <Campo etiqueta="Nombre" autoCapitalize="words" value={nombre} maxLength={40} onChangeText={(v) => { setNombre(v); setError(''); }} />
          {error ? <Aviso tono="rojo" icono="alert-circle" texto={error} /> : null}
          <Boton icono="checkmark" titulo="Guardar nombre" cargando={ocupado} onPress={guardarNombre} />
        </Tarjeta>
      </Pantalla>
    );
  }

  return (
    <Pantalla titulo={eliminar ? 'Eliminar cuenta' : 'Cambiar contraseña'} subtitulo={sesion.usuario?.correo} atras>
      {eliminar ? (
        <Aviso tono="rojo" icono="warning" texto="Se borra tu cuenta del servidor. Los datos de préstamos siguen guardados en este celular: expórtalos antes si los necesitas." />
      ) : null}
      <Tarjeta>
        {campo('Contraseña actual', actual, setActual)}
        {!eliminar ? campo('Contraseña nueva', nueva, setNueva) : null}
        {!eliminar ? campo('Repite la contraseña nueva', repetir, setRepetir) : null}
        {error ? <Aviso tono="rojo" icono="alert-circle" texto={error} /> : null}
        <Boton
          variante={eliminar ? 'peligro' : 'principal'}
          icono={eliminar ? 'trash' : 'checkmark'}
          titulo={eliminar ? 'Eliminar mi cuenta' : 'Guardar contraseña'}
          cargando={ocupado}
          onPress={guardar}
        />
      </Tarjeta>
    </Pantalla>
  );
}
