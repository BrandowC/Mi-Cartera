/** Compartir el Excel y escoger archivos para importar. */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { hojasDeDatos } from './excel';
import { desdeCsv, desdeFilas, type ClienteImportado } from './importar';
import type { Datos } from './tipos';
import { crearXlsx, leerXlsx } from './xlsx';

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MAX_ARCHIVO = 5_000_000;

export async function exportarExcel(datos: Datos, hoy: string): Promise<void> {
  const bytes = crearXlsx(hojasDeDatos(datos, hoy));
  const nombre = `mi-cartera-${hoy}.xlsx`;

  if (Platform.OS === 'web') {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: TIPO_EXCEL }));
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
    return;
  }
  const archivo = new File(Paths.cache, nombre);
  if (archivo.exists) archivo.delete();
  archivo.create();
  await archivo.write(bytes);
  await Sharing.shareAsync(archivo.uri, { mimeType: TIPO_EXCEL, UTI: 'org.openxmlformats.spreadsheetml.sheet', dialogTitle: 'Guardar Excel' });
}

/** Lee clientes de un Excel (.xlsx) o un CSV. Devuelve null si no se escoge nada. */
export async function escogerHojaDeClientes(): Promise<ClienteImportado[] | null> {
  const resultado = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (resultado.canceled) return null;
  const elegido = resultado.assets[0];
  if ((elegido.size ?? 0) > MAX_ARCHIVO) throw new Error('El archivo es demasiado grande (máximo 5 MB).');

  const bytes = Platform.OS === 'web' && elegido.file
    ? new Uint8Array(await elegido.file.arrayBuffer())
    : await new File(elegido.uri).bytes();

  // Los .xlsx son archivos ZIP: empiezan con "PK".
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const hojas = leerXlsx(bytes);
    const preferida = hojas.find((h) => /cliente/i.test(h.nombre)) ?? hojas[0];
    return preferida ? desdeFilas(preferida.filas) : [];
  }
  if (/\.(csv|txt)$/i.test(elegido.name)) return desdeFilas(desdeCsv(new TextDecoder().decode(bytes)));
  throw new Error('Escoge un archivo de Excel (.xlsx) o CSV. Para fotos usa los botones de cámara o galería.');
}

/** Foto de una lista de clientes, en base64, para leerla en el servidor. */
export async function escogerFotoDeLista(origen: 'camara' | 'galeria'): Promise<string | null> {
  if (origen === 'camara') {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) throw new Error('Activa el permiso de la cámara en los ajustes del celular.');
  }
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, base64: true };
  const resultado = origen === 'camara'
    ? await ImagePicker.launchCameraAsync(opciones)
    : await ImagePicker.launchImageLibraryAsync(opciones);
  if (resultado.canceled) return null;
  const base64 = resultado.assets[0].base64;
  if (!base64) throw new Error('No pudimos leer la foto.');
  return base64;
}
