import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Seccion } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import { Chips, Interruptor } from '@/components/Opciones';
import { Pantalla } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { TarjetaPerfil } from '@/components/TarjetaPerfil';
import { Texto } from '@/components/Texto';
import { useResumenes } from '@/hooks/useResumenes';
import { useSesion } from '@/hooks/useSesion';
import { useStore } from '@/hooks/useStore';
import { exportarExcel } from '@/utils/archivos';
import { avisar, confirmar, mensajeDeError } from '@/utils/dialogos';
import { hayNotificaciones, pedirPermiso, permisoDado, probarAviso, programarRecordatorios } from '@/utils/recordatorios';
import { activarBiometria, estadoBiometria, type EstadoBiometria } from '@/utils/seguridad';

export default function Ajustes() {
  const ajustes = useStore((s) => s.ajustes);
  const cambiar = useStore((s) => s.cambiarAjustes);
  const usuario = useSesion((s) => s.usuario);
  const salir = useSesion((s) => s.salir);
  const [biometria, setBiometria] = useState<EstadoBiometria | null>(null);
  const [exportando, setExportando] = useState(false);
  const resumenes = useResumenes();
  const [permiso, setPermiso] = useState(permisoDado);

  useEffect(() => {
    estadoBiometria()
      .then(setBiometria)
      .catch(() => setBiometria({ disponible: false, nombre: 'Huella', motivo: 'No pudimos revisar este celular.' }));
  }, []);

  const recordatorios = async (activar: boolean) => {
    if (activar && !(await pedirPermiso())) {
      avisar('Sin permiso', 'Activa las notificaciones de Mi Cartera en los ajustes del celular.');
      return;
    }
    await cambiar({ recordatorios: activar });
    setPermiso(permisoDado());
    // En la web el ajuste puede no cambiar (ya estaba activado) y aun así falta registrar el celular.
    if (Platform.OS === 'web' && activar) await programarRecordatorios(resumenes, useStore.getState().hoy, true, ajustes.horaRecordatorio);
  };

  const probar = async () => {
    try {
      await probarAviso();
    } catch (e) {
      avisar('No se pudo probar', mensajeDeError(e));
    }
  };

  const usarBiometria = async (activar: boolean) => {
    try {
      if (activar && !(await activarBiometria())) throw new Error('No pudimos confirmar que eres tú.');
    } catch (e) {
      avisar('No se activó', mensajeDeError(e));
      return;
    }
    await cambiar({ biometria: activar });
  };

  const exportar = async () => {
    setExportando(true);
    try {
      await exportarExcel(
        (({ clientes, prestamos, cuotas, pagos, renovaciones, fondos, pagosFondo }) => ({ clientes, prestamos, cuotas, pagos, renovaciones, fondos, pagosFondo }))(useStore.getState()),
        useStore.getState().hoy,
      );
    } catch (e) {
      avisar('No se pudo exportar', mensajeDeError(e));
    } finally {
      setExportando(false);
    }
  };

  const cerrarSesion = async () => {
    if (!(await confirmar('¿Cerrar sesión?', 'Tus datos se quedan guardados en este celular.', 'Cerrar sesión'))) return;
    router.replace('/');
    await salir();
  };

  return (
    <Pantalla titulo="Ajustes" subtitulo="Personaliza tu app">
      <Boton icono="wallet" titulo="Plata que me prestaron" onPress={() => router.push('/capital')} />

      <Seccion titulo="Recordatorios" />
      <Tarjeta>
        {hayNotificaciones ? (
          <>
            <Interruptor titulo="Avisarme los cobros del día" valor={ajustes.recordatorios && permiso} onChange={recordatorios} />
            {ajustes.recordatorios && permiso ? (
              <Chips
                valor={String(ajustes.horaRecordatorio)}
                onChange={(h) => cambiar({ horaRecordatorio: Number(h) })}
                opciones={[6, 7, 8, 9, 12, 17].map((h) => ({ valor: String(h), nombre: h < 12 ? `${h} a. m.` : `${h === 12 ? 12 : h - 12} ${h === 12 ? 'm.' : 'p. m.'}` }))}
              />
            ) : null}
            <Texto tipo="pequena" suave>
              Suena a esa hora solo los días en que vence alguna cuota. Un día sin cobros no avisa. Si hay plata atrasada, el aviso también la menciona. Si ya cobraste, no avisa.
            </Texto>
            {Platform.OS === 'web' && ajustes.recordatorios && permiso ? (
              <Boton variante="secundario" icono="notifications" titulo="Enviar aviso de prueba" onPress={probar} />
            ) : null}
          </>
        ) : (
          <Texto suave>Para recibir avisos, instala la app en la pantalla de inicio y ábrela desde su ícono. En iPhone se necesita iOS 16.4 o superior.</Texto>
        )}
      </Tarjeta>

      <Seccion titulo="Seguridad" />
      <Tarjeta>
        <Interruptor
          titulo="Pedir PIN al abrir"
          detalle="Protege los datos si alguien toma tu celular."
          valor={ajustes.bloqueo}
          onChange={(activar) => router.push(activar ? '/pin?modo=crear' : '/pin?modo=quitar')}
        />
        {ajustes.bloqueo ? (
          <>
            <Interruptor
              titulo={`Usar ${biometria?.nombre === 'Huella' ? 'huella' : (biometria?.nombre ?? 'huella o Face ID')}`}
              detalle={biometria?.disponible ? 'Entras sin escribir el PIN. El PIN sigue sirviendo.' : (biometria?.motivo ?? 'Revisando…')}
              valor={ajustes.biometria && Boolean(biometria?.disponible)}
              deshabilitado={!biometria?.disponible}
              onChange={usarBiometria}
            />
            <Boton compacto variante="secundario" icono="key" titulo="Cambiar PIN" onPress={() => router.push('/pin?modo=cambiar')} />
          </>
        ) : (
          <Texto tipo="pequena" suave>Activa el PIN para poder entrar también con huella o Face ID.</Texto>
        )}
      </Tarjeta>

      <Seccion titulo="Mi perfil" />
      <TarjetaPerfil
        nombre={usuario?.nombre ?? ''}
        correo={usuario?.correo ?? ''}
        onNombre={() => router.push('/cuenta?modo=nombre')}
        onClave={() => router.push('/cuenta?modo=clave')}
        onSalir={cerrarSesion}
        onEliminar={() => router.push('/cuenta?modo=eliminar')}
      />

      <Seccion titulo="Excel" />
      <Tarjeta>
        <Texto tipo="pequena" suave>Exporta tus clientes, préstamos, cuotas y pagos en tablas con colores. Importa clientes desde un Excel o una foto.</Texto>
        <Boton icono="download" titulo="Exportar a Excel" cargando={exportando} onPress={exportar} />
        <Boton variante="secundario" icono="cloud-upload" titulo="Importar (Excel o foto)" onPress={() => router.push('/importar')} />
      </Tarjeta>

      <Boton variante="texto" icono="help-circle" titulo="Ver el tutorial otra vez" onPress={() => cambiar({ onboardingVisto: false })} />
    </Pantalla>
  );
}
