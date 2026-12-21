import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Asistente } from '@/components/Asistente';
import { Avatar } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import { Campo, CampoCedula, CampoCelular } from '@/components/Campos';
import { volver } from '@/components/Pantalla';
import { guardarCliente, type DatosCliente } from '@/db/repositorio';
import { useAviso } from '@/hooks/useAviso';
import { useSeleccion } from '@/hooks/useSeleccion';
import { useStore } from '@/hooks/useStore';
import { espacio } from '@/theme/theme';
import { avisar, mensajeDeError } from '@/utils/dialogos';
import { formatCedula } from '@/utils/formato';
import { escogerFoto } from '@/utils/fotos';
import { haptica } from '@/utils/haptica';

const VACIO: DatosCliente = {
  nombre: '', cedula: '', celular: '', celular2: '', direccion: '', barrio: '', ciudad: '',
  refNombre: '', refTelefono: '', foto: '', notas: '',
};

type Errores = Partial<Record<keyof DatosCliente, string>>;

const PASOS = [
  { pregunta: '¿Quién es el cliente?', explicacion: 'Escribe su nombre y cédula.' },
  { pregunta: '¿A qué número lo llamas?', explicacion: 'El celular tiene 10 números.' },
  { pregunta: '¿Dónde vive?', explicacion: '' },
  { pregunta: 'Referencia personal', explicacion: 'Alguien que lo conozca. Puedes saltar este paso.' },
  { pregunta: 'Foto y notas', explicacion: 'Todo esto es opcional.' },
];

export default function ClienteFormulario() {
  const { id, para } = useLocalSearchParams<{ id?: string; para?: string }>();
  const clientes = useStore((s) => s.clientes);
  const ejecutar = useStore((s) => s.ejecutar);
  const mostrar = useAviso((s) => s.mostrar);
  const elegir = useSeleccion((s) => s.elegir);

  const [datos, setDatos] = useState<DatosCliente>(() => {
    const existente = clientes.find((c) => c.id === id);
    if (existente) return { ...existente };
    return { ...VACIO, ciudad: clientes[0]?.ciudad ?? '' };
  });
  const [paso, setPaso] = useState(0);
  const [errores, setErrores] = useState<Errores>({});

  const cambiar = (campo: keyof DatosCliente) => (valor: string) => {
    setDatos((d) => ({ ...d, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const validar = (): Errores => {
    const e: Errores = {};
    const telefonoCorto = 'El número debe tener 10 dígitos.';
    if (paso === 0) {
      if (datos.nombre.trim().length < 3) e.nombre = 'Escribe el nombre completo del cliente.';
      const repetido = clientes.find((c) => c.cedula === datos.cedula && c.id !== id);
      if (datos.cedula.length < 5) e.cedula = 'Escribe la cédula completa (mínimo 5 números).';
      else if (repetido) e.cedula = `Esa cédula ya es de ${repetido.nombre}.`;
    }
    if (paso === 1) {
      if (datos.celular.length !== 10) e.celular = telefonoCorto;
      if (datos.celular2 && datos.celular2.length !== 10) e.celular2 = telefonoCorto;
    }
    if (paso === 2) {
      if (!datos.direccion.trim()) e.direccion = 'Escribe la dirección.';
      if (!datos.barrio.trim()) e.barrio = 'Escribe el barrio.';
      if (!datos.ciudad.trim()) e.ciudad = 'Escribe la ciudad.';
    }
    if (paso === 3 && datos.refTelefono && datos.refTelefono.length < 7) e.refTelefono = 'Ese teléfono está incompleto.';
    return e;
  };

  const siguiente = async () => {
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length) {
      haptica.error();
      return;
    }
    if (paso < PASOS.length - 1) {
      setPaso(paso + 1);
      return;
    }
    const limpio = Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, v.trim()])) as DatosCliente;
    const clienteId = await ejecutar(() => guardarCliente(limpio, id));
    haptica.exito();
    mostrar(id ? 'Cambios guardados' : 'Cliente creado');
    if (para === 'prestamo') {
      elegir(clienteId);
      volver();
    } else if (id) volver();
    else router.replace(`/cliente/${clienteId}`);
  };

  const atras = useCallback(() => setPaso((p) => Math.max(p - 1, 0)), []);

  const foto = async (origen: 'camara' | 'galeria') => {
    try {
      const nombre = await escogerFoto(origen);
      if (nombre) cambiar('foto')(nombre);
    } catch (e) {
      avisar('No pudimos guardar la foto', mensajeDeError(e));
    }
  };

  return (
    <Asistente
      titulo={id ? 'Editar cliente' : 'Nuevo cliente'}
      paso={paso}
      totalPasos={PASOS.length}
      pregunta={PASOS[paso].pregunta}
      explicacion={PASOS[paso].explicacion}
      textoSiguiente={paso === PASOS.length - 1 ? 'Guardar cliente' : undefined}
      iconoSiguiente={paso === PASOS.length - 1 ? 'checkmark' : undefined}
      onSiguiente={siguiente}
      onAtras={atras}
    >
      {paso === 0 ? (
        <>
          <Campo etiqueta="Nombre completo" placeholder="Carlos Andrés Pérez" autoCapitalize="words" value={datos.nombre} onChangeText={cambiar('nombre')} error={errores.nombre} maxLength={80} />
          <CampoCedula etiqueta="Cédula" valor={datos.cedula} onChange={cambiar('cedula')} error={errores.cedula} ayuda={datos.cedula ? `C.C. ${formatCedula(datos.cedula)}` : undefined} />
        </>
      ) : null}
      {paso === 1 ? (
        <>
          <CampoCelular etiqueta="Celular principal" valor={datos.celular} onChange={cambiar('celular')} error={errores.celular} />
          <CampoCelular etiqueta="Celular alterno" opcional ayuda="Por si no contesta el principal." valor={datos.celular2} onChange={cambiar('celular2')} error={errores.celular2} />
        </>
      ) : null}
      {paso === 2 ? (
        <>
          <Campo etiqueta="Dirección" placeholder="Calle 10 # 20-30" value={datos.direccion} onChangeText={cambiar('direccion')} error={errores.direccion} maxLength={120} />
          <Campo etiqueta="Barrio" autoCapitalize="words" value={datos.barrio} onChangeText={cambiar('barrio')} error={errores.barrio} maxLength={60} />
          <Campo etiqueta="Ciudad" autoCapitalize="words" value={datos.ciudad} onChangeText={cambiar('ciudad')} error={errores.ciudad} maxLength={60} />
        </>
      ) : null}
      {paso === 3 ? (
        <>
          <Campo etiqueta="Nombre de la referencia" opcional autoCapitalize="words" value={datos.refNombre} onChangeText={cambiar('refNombre')} maxLength={80} />
          <CampoCelular etiqueta="Teléfono de la referencia" opcional valor={datos.refTelefono} onChange={cambiar('refTelefono')} error={errores.refTelefono} />
        </>
      ) : null}
      {paso === 4 ? (
        <>
          <View style={{ alignItems: 'center', gap: espacio.m }}>
            <Avatar nombre={datos.nombre} foto={datos.foto} tamano={120} />
            <View style={{ flexDirection: 'row', gap: espacio.m }}>
              <Boton compacto variante="secundario" icono="camera" titulo="Cámara" onPress={() => foto('camara')} />
              <Boton compacto variante="secundario" icono="images" titulo="Galería" onPress={() => foto('galeria')} />
            </View>
            {datos.foto ? <Boton compacto variante="texto" titulo="Quitar foto" onPress={() => cambiar('foto')('')} /> : null}
          </View>
          <Campo etiqueta="Notas" opcional multiline placeholder="Por ejemplo: cobrar en la tarde" value={datos.notas} onChangeText={cambiar('notas')} maxLength={500} />
        </>
      ) : null}
    </Asistente>
  );
}
