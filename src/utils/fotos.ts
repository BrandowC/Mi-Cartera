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

/**
 * En la web el selector devuelve un enlace temporal (blob:) que muere al cerrar la app.
 * Se recorta en cuadrado, se achica y se guarda la imagen misma.
 */
function guardarEnTexto(uri: string): Promise<string> {
  return new Promise((resolver, fallar) => {
    const imagen = new window.Image();
    imagen.onload = () => {
      const lado = Math.min(imagen.naturalWidth, imagen.naturalHeight);
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = Math.min(lado, 480);
      const dibujo = lienzo.getContext('2d');
      if (!dibujo) return fallar(new Error('No pudimos preparar la foto.'));
      dibujo.drawImage(imagen, (imagen.naturalWidth - lado) / 2, (imagen.naturalHeight - lado) / 2, lado, lado, 0, 0, lienzo.width, lienzo.height);
      resolver(lienzo.toDataURL('image/jpeg', 0.7));
    };
    imagen.onerror = () => fallar(new Error('No pudimos leer esa foto. Prueba con otra.'));
    imagen.src = uri;
  });
}

export function uriDeFoto(nombre: string): string {
  // Los enlaces temporales guardados antes ya no sirven: se muestran las iniciales.
  if (!nombre || nombre.startsWith('blob:')) return '';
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
  if (esWeb) return guardarEnTexto(uri);
  asegurarCarpeta();
  const nombre = `${Date.now()}.jpg`;
  await new File(uri).copy(new File(carpeta(), nombre));
  return nombre;
}

