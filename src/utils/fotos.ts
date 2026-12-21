/**
 * Fotos de clientes. En la base de datos se guarda solo el nombre del archivo
 * (la ruta de la app puede cambiar entre actualizaciones en iPhone).
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { avisar } from './dialogos';

const esWeb = Platform.OS === 'web';
const carpeta = () => new Directory(Paths.document, 'fotos');

export function uriDeFoto(nombre: string): string {
  if (!nombre) return '';
  if (esWeb || nombre.includes(':')) return nombre;
  return new File(carpeta(), nombre).uri;
}

function asegurarCarpeta() {
  carpeta().create({ intermediates: true, idempotent: true });
}

export async function escogerFoto(origen: 'camara' | 'galeria'): Promise<string | null> {
  if (origen === 'camara') {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) {
      avisar('Sin permiso', 'Activa el permiso de la cámara en los ajustes del celular.');
      return null;
    }
  }
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.4 };
  const resultado = origen === 'camara'
    ? await ImagePicker.launchCameraAsync(opciones)
    : await ImagePicker.launchImageLibraryAsync(opciones);
  if (resultado.canceled) return null;

  const uri = resultado.assets[0].uri;
  if (esWeb) return uri;
  asegurarCarpeta();
  const nombre = `${Date.now()}.jpg`;
  await new File(uri).copy(new File(carpeta(), nombre));
  return nombre;
}

