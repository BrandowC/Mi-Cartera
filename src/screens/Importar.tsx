import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { leerFotoEnServidor } from '@/hooks/useSesion';
import { Aviso } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import { Campo, CampoCedula, CampoCelular } from '@/components/Campos';
import { Interruptor } from '@/components/Opciones';
import { Pantalla, volver } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { crearClientes } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useStore } from '@/hooks/useStore';
import { useTema } from '@/hooks/useTema';
import { espacio } from '@/theme/theme';
import { escogerFotoDeLista, escogerHojaDeClientes } from '@/utils/archivos';
import { avisar, mensajeDeError } from '@/utils/dialogos';
import { plural } from '@/utils/formato';
import { haptica } from '@/utils/haptica';
import { desdeTexto, revisar, type ClienteImportado, type Problema } from '@/utils/importar';

const PROBLEMAS: Record<Exclude<Problema, null>, string> = {
  'sin-nombre': 'Falta el nombre.',
  'sin-cedula': 'Falta la cédula (mínimo 5 números).',
  repetido: 'Ya tienes un cliente con esa cédula.',
};

const MAXIMO = 300;

type Fila = ClienteImportado & { incluir: boolean };

export default function Importar() {
  const c = useTema();
  const existentes = useStore((s) => s.clientes);
  const ejecutar = useStore((s) => s.ejecutar);
  const mostrar = useAviso((s) => s.mostrar);
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [ocupado, setOcupado] = useState('');

  const cargar = async (mensaje: string, obtener: () => Promise<ClienteImportado[] | null>) => {
    setOcupado(mensaje);
    try {
      const encontrados = await obtener();
      if (!encontrados) return;
      if (!encontrados.length) {
        avisar('No encontramos clientes', 'Revisa que haya columnas como Nombre, Cédula y Celular, o toma la foto más cerca y con buena luz.');
        return;
      }
      setFilas(encontrados.slice(0, MAXIMO).map((x) => ({ ...x, incluir: true })));
    } catch (e) {
      avisar('No se pudo leer', mensajeDeError(e));
    } finally {
      setOcupado('');
    }
  };

  const deFoto = (origen: 'camara' | 'galeria') =>
    cargar('Leyendo la foto… puede tardar un momento.', async () => {
      const base64 = await escogerFotoDeLista(origen);
      return base64 ? desdeTexto(await leerFotoEnServidor(base64)) : null;
    });

  const problemas = filas
    ? revisar(
        // Los que no se van a incluir no cuentan como repetidos.
        filas.map((f) => (f.incluir ? f : { ...f, cedula: '' })),
        existentes.map((x) => x.cedula),
      )
    : [];
  const listos = filas?.filter((f, i) => f.incluir && !problemas[i]) ?? [];

  const cambiar = (i: number, cambios: Partial<Fila>) => setFilas((lista) => lista!.map((f, j) => (j === i ? { ...f, ...cambios } : f)));

  const importar = async () => {
    if (!listos.length) return;
    setOcupado('Guardando…');
    try {
      const deshacer = await ejecutar(() => crearClientes(listos.map(({ incluir: _, ...cliente }) => cliente)));
      haptica.exito();
      volver();
      mostrar(`Se importaron ${plural(listos.length, 'cliente', 'clientes')}`, () => ejecutar(deshacer));
    } catch (e) {
      avisar('No se pudo importar', mensajeDeError(e));
    } finally {
      setOcupado('');
    }
  };

  return (
    <Pantalla titulo="Importar clientes" subtitulo="Desde Excel o una foto" atras>
      {ocupado ? (
        <Tarjeta>
          <ActivityIndicator size="large" color={c.acento} />
          <Texto centrado>{ocupado}</Texto>
        </Tarjeta>
      ) : null}

      {!filas ? (
        <>
          <Tarjeta>
            <Texto tipo="grande" negrita>📊 Desde un archivo</Texto>
            <Texto suave>Excel (.xlsx) o CSV con títulos como Nombre, Cédula, Celular, Dirección, Barrio y Ciudad.</Texto>
            <Boton icono="document-attach" titulo="Escoger archivo" onPress={() => cargar('Leyendo el archivo…', escogerHojaDeClientes)} />
          </Tarjeta>
          <Tarjeta indice={1}>
            <Texto tipo="grande" negrita>📷 Desde una foto</Texto>
            <Texto suave>Funciona mejor con listas impresas y buena luz. La letra a mano puede leerse mal. Necesita conexión con el servidor.</Texto>
            <View style={{ flexDirection: 'row', gap: espacio.s }}>
              <Boton compacto variante="secundario" icono="camera" titulo="Cámara" onPress={() => deFoto('camara')} style={{ flex: 1 }} />
              <Boton compacto variante="secundario" icono="images" titulo="Galería" onPress={() => deFoto('galeria')} style={{ flex: 1 }} />
            </View>
          </Tarjeta>
        </>
      ) : (
        <>
          <Aviso tono="amarillo" texto={`Encontramos ${plural(filas.length, 'cliente', 'clientes')}. Revisa los datos antes de importar.`} />
          {filas.map((f, i) => (
            <Tarjeta key={i} indice={i}>
              <Interruptor titulo={f.nombre || 'Sin nombre'} detalle="Incluir" valor={f.incluir} onChange={(incluir) => cambiar(i, { incluir })} />
              {f.incluir ? (
                <>
                  <Campo etiqueta="Nombre" value={f.nombre} onChangeText={(nombre) => cambiar(i, { nombre })} />
                  <CampoCedula etiqueta="Cédula" valor={f.cedula} onChange={(cedula) => cambiar(i, { cedula })} />
                  <CampoCelular etiqueta="Celular" opcional valor={f.celular} onChange={(celular) => cambiar(i, { celular })} />
                  {problemas[i] ? <Aviso tono="rojo" icono="alert-circle" texto={PROBLEMAS[problemas[i]!]} /> : null}
                </>
              ) : null}
            </Tarjeta>
          ))}
          <Boton
            icono="checkmark"
            titulo={listos.length ? `Importar ${plural(listos.length, 'cliente', 'clientes')}` : 'No hay clientes listos'}
            cargando={Boolean(ocupado)}
            onPress={importar}
          />
          <Boton variante="texto" titulo="Empezar de nuevo" onPress={() => setFilas(null)} />
        </>
      )}
    </Pantalla>
  );
}
