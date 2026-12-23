import { router } from 'expo-router';
import { Boton } from '@/components/Boton';
import { Pantalla } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { TarjetaPerfil } from '@/components/TarjetaPerfil';
import { useSesion } from '@/hooks/useSesion';
import { useStore } from '@/hooks/useStore';
import { confirmar, avisar, mensajeDeError } from '@/utils/dialogos';
import { escogerFoto } from '@/utils/fotos';

export default function Perfil() {
  const usuario = useSesion((s) => s.usuario);
  const salir = useSesion((s) => s.salir);
  const foto = useStore((s) => s.ajustes.fotoPerfil);
  const cambiar = useStore((s) => s.cambiarAjustes);

  const ponerFoto = async (origen: 'camara' | 'galeria') => {
    try {
      const nueva = await escogerFoto(origen);
      if (nueva) await cambiar({ fotoPerfil: nueva });
    } catch (e) {
      avisar('No pudimos guardar la foto', mensajeDeError(e));
    }
  };

  const cerrarSesion = async () => {
    if (!(await confirmar('¿Cerrar sesión?', 'Tus datos se quedan guardados en este celular.', 'Cerrar sesión'))) return;
    router.replace('/');
    await salir();
  };

  return (
    <Pantalla titulo="Mi perfil" subtitulo="Tu cuenta">
      <TarjetaPerfil
        nombre={usuario?.nombre ?? ''}
        correo={usuario?.correo ?? ''}
        foto={foto}
        onNombre={() => router.push('/cuenta?modo=nombre')}
        onClave={() => router.push('/cuenta?modo=clave')}
        onSalir={cerrarSesion}
        onEliminar={() => router.push('/cuenta?modo=eliminar')}
      />
      <Tarjeta>
        <Boton icono="images" titulo={foto ? 'Cambiar mi foto' : 'Poner mi foto'} onPress={() => ponerFoto('galeria')} />
        <Boton variante="secundario" icono="camera" titulo="Tomarme una foto" onPress={() => ponerFoto('camara')} />
        {foto ? <Boton compacto variante="texto" titulo="Quitar foto" onPress={() => cambiar({ fotoPerfil: '' })} /> : null}
      </Tarjeta>
    </Pantalla>
  );
}
