/**
 * Archivos de Excel (.xlsx) con colores. Un .xlsx es un ZIP con documentos XML;
 * aquí se escribe y se lee solo lo que la app necesita.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

export type Tono = 'verde' | 'amarillo' | 'rojo';
export type TipoColumna = 'texto' | 'dinero' | 'numero' | 'porcentaje' | 'fecha';
export type Celda = string | number | { valor: string; tono: Tono };

export interface Columna {
  titulo: string;
  ancho: number;
  tipo?: TipoColumna;
  /** Suma la columna en la fila de totales. */
  total?: boolean;
}

export interface Hoja {
  nombre: string;
  titulo: string;
  subtitulo?: string;
  columnas: Columna[];
  filas: Celda[][];
}

const escapar = (t: string) =>
  t
    // Los caracteres de control dañan el archivo.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function letraColumna(indice: number): string {
  let n = indice + 1;
  let letras = '';
  while (n > 0) {
    letras = String.fromCharCode(65 + ((n - 1) % 26)) + letras;
    n = Math.floor((n - 1) / 26);
  }
  return letras;
}

/** "2026-11-30" -> número de serie de Excel. */
export function serialDeFecha(iso: string): number {
  const [a, m, d] = iso.split('-').map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

const COLORES = {
  titulo: 'FF12323F',
  encabezado: 'FFFF6F61',
  cebra: 'FFFFF3EE',
  total: 'FFFFD8C4',
  borde: 'FFF0CFC3',
  verde: ['FFDFF5E8', 'FF176B48'],
  amarillo: ['FFFCEFC7', 'FF7A5600'],
  rojo: ['FFFCE0E8', 'FFA81E48'],
} as const;

const FORMATOS: Record<TipoColumna, number> = { texto: 0, numero: 3, dinero: 164, porcentaje: 165, fecha: 166 };

interface Estilo {
  letra?: { color?: string; negrita?: boolean; tamano?: number };
  fondo?: string;
  borde?: boolean;
  formato?: number;
  centrado?: boolean;
}

/** Excel pide los estilos en una lista aparte: se arma a medida que se usan. */
function crearEstilos() {
  const letras = ['<font><sz val="11"/><name val="Calibri"/></font>'];
  const fondos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const estilos = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const agregar = (lista: string[], xml: string) => {
    const i = lista.indexOf(xml);
    return i >= 0 ? i : lista.push(xml) - 1;
  };
  return {
    usar(e: Estilo): number {
      const l = e.letra ?? {};
      const letra = agregar(letras, `<font>${l.negrita ? '<b/>' : ''}<sz val="${l.tamano ?? 11}"/>${l.color ? `<color rgb="${l.color}"/>` : ''}<name val="Calibri"/></font>`);
      const fondo = e.fondo ? agregar(fondos, `<fill><patternFill patternType="solid"><fgColor rgb="${e.fondo}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
      const formato = e.formato ?? 0;
      return agregar(
        estilos,
        `<xf numFmtId="${formato}" fontId="${letra}" fillId="${fondo}" borderId="${e.borde ? 1 : 0}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"${e.centrado ? ' horizontal="center"' : ''}/></xf>`,
      );
    },
    xml(): string {
      const lado = (n: string) => `<${n} style="thin"><color rgb="${COLORES.borde}"/></${n}>`;
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0"/><numFmt numFmtId="165" formatCode="#,##0.00&quot;%&quot;"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/></numFmts><fonts count="${letras.length}">${letras.join('')}</fonts><fills count="${fondos.length}">${fondos.join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${lado('left')}${lado('right')}${lado('top')}${lado('bottom')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${estilos.length}">${estilos.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    },
  };
}

function xmlHoja(hoja: Hoja, estilos: ReturnType<typeof crearEstilos>): string {
  const ultima = letraColumna(hoja.columnas.length - 1);
  const texto = (ref: string, valor: string, s: number) =>
    `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`;
  const fila = (n: number, alto: number, celdas: string) => `<row r="${n}" ht="${alto}" customHeight="1">${celdas}</row>`;
  const franja = (n: number, valor: string, s: number) =>
    hoja.columnas.map((_, i) => (i ? `<c r="${letraColumna(i)}${n}" s="${s}"/>` : texto(`A${n}`, valor, s))).join('');

  const sTitulo = estilos.usar({ letra: { color: 'FFFFFFFF', negrita: true, tamano: 18 }, fondo: COLORES.titulo });
  const sSub = estilos.usar({ letra: { color: 'FFFFB08A' }, fondo: COLORES.titulo });
  const sEncabezado = estilos.usar({ letra: { color: 'FFFFFFFF', negrita: true }, fondo: COLORES.encabezado, borde: true, centrado: true });

  const filas = [
    fila(1, 30, franja(1, hoja.titulo, sTitulo)),
    fila(2, 20, franja(2, hoja.subtitulo ?? '', sSub)),
    fila(3, 24, hoja.columnas.map((c, i) => texto(`${letraColumna(i)}3`, c.titulo, sEncabezado)).join('')),
  ];

  hoja.filas.forEach((datos, f) => {
    const n = f + 4;
    const cebra = f % 2 ? COLORES.cebra : undefined;
    filas.push(fila(n, 20, hoja.columnas.map((columna, i) => {
      const celda = datos[i] ?? '';
      const ref = `${letraColumna(i)}${n}`;
      if (typeof celda === 'object') {
        const [fondo, color] = COLORES[celda.tono];
        return texto(ref, celda.valor, estilos.usar({ letra: { color, negrita: true }, fondo, borde: true, centrado: true }));
      }
      const s = estilos.usar({ fondo: cebra, borde: true, formato: FORMATOS[columna.tipo ?? 'texto'] });
      return typeof celda === 'number' ? `<c r="${ref}" s="${s}"><v>${celda}</v></c>` : texto(ref, celda, s);
    }).join('')));
  });

  const finDatos = hoja.filas.length + 3;
  if (hoja.filas.length && hoja.columnas.some((c) => c.total)) {
    const n = finDatos + 1;
    filas.push(fila(n, 24, hoja.columnas.map((columna, i) => {
      const letra = letraColumna(i);
      const s = estilos.usar({ letra: { negrita: true }, fondo: COLORES.total, borde: true, formato: FORMATOS[columna.tipo ?? 'texto'] });
      if (columna.total) {
        const suma = hoja.filas.reduce((t, d) => t + (typeof d[i] === 'number' ? (d[i] as number) : 0), 0);
        return `<c r="${letra}${n}" s="${s}"><f>SUBTOTAL(9,${letra}4:${letra}${finDatos})</f><v>${suma}</v></c>`;
      }
      return i === 0 ? texto(`A${n}`, 'TOTAL', s) : `<c r="${letra}${n}" s="${s}"/>`;
    }).join('')));
  }

  const anchos = hoja.columnas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.ancho}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="${COLORES.encabezado}"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${anchos}</cols><sheetData>${filas.join('')}</sheetData><autoFilter ref="A3:${ultima}${Math.max(finDatos, 3)}"/><mergeCells count="2"><mergeCell ref="A1:${ultima}1"/><mergeCell ref="A2:${ultima}2"/></mergeCells><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

export function crearXlsx(hojas: Hoja[]): Uint8Array {
  const estilos = crearEstilos();
  const archivos: Record<string, Uint8Array> = {};
  const poner = (ruta: string, xml: string) => {
    archivos[ruta] = strToU8(xml);
  };
  const cabecera = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const oficina = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const tipoHoja = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

  hojas.forEach((h, i) => poner(`xl/worksheets/sheet${i + 1}.xml`, xmlHoja(h, estilos)));
  poner('xl/styles.xml', estilos.xml());
  poner('[Content_Types].xml', `${cabecera}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipoHoja}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipoHoja}.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipoHoja}.worksheet+xml"/>`).join('')}</Types>`);
  poner('_rels/.rels', `${cabecera}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${oficina}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  poner('xl/workbook.xml', `${cabecera}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${oficina}"><sheets>${hojas.map((h, i) => `<sheet name="${escapar(h.nombre.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  poner('xl/_rels/workbook.xml.rels', `${cabecera}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${oficina}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="${oficina}/styles" Target="styles.xml"/></Relationships>`);

  return zipSync(archivos, { level: 6 });
}

/* ---------- Lectura ---------- */

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const desescapar = (t: string) =>
  t.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (todo, e: string) => {
    if (e[0] !== '#') return ENTIDADES[e] ?? todo;
    const codigo = e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : todo;
  });

const textos = (xml: string) =>
  [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => desescapar(m[1])).join('');

const atributo = (xml: string, nombre: string) => new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(xml)?.[1] ?? '';

export interface HojaLeida {
  nombre: string;
  filas: string[][];
}

const MAX_DESCOMPRIMIDO = 20_000_000;

export function leerXlsx(bytes: Uint8Array): HojaLeida[] {
  const dañado = new Error('No pudimos leer ese Excel. Guárdalo como .xlsx e inténtalo otra vez.');
  let archivos: Record<string, Uint8Array>;
  try {
    let total = 0;
    archivos = unzipSync(bytes, {
      filter: (f) => {
        if (!/^xl\/.*\.(xml|rels)$/.test(f.name)) return false;
        total += f.originalSize;
        return total <= MAX_DESCOMPRIMIDO;
      },
    });
  } catch {
    throw dañado;
  }
  // Algunos programas usan prefijos (<x:row>); se quitan para leer igual.
  const leer = (ruta: string) => (archivos[ruta] ? strFromU8(archivos[ruta]).replace(/<(\/?)\w+:/g, '<$1') : '');
  const libro = leer('xl/workbook.xml');
  if (!libro) throw dañado;

  const compartidos = [...leer('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
  const rutas = new Map(
    [...leer('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s([^>]*?)\/?>/g)].map((m) => {
      const destino = atributo(m[1], 'Target').replace(/^\//, '');
      return [atributo(m[1], 'Id'), destino.startsWith('xl/') ? destino : `xl/${destino}`];
    }),
  );

  return [...libro.matchAll(/<sheet\s([^>]*?)\/?>/g)].map((m) => {
    const xml = leer(rutas.get(/\sr:id="([^"]*)"|(?:^|\s)id="([^"]*)"/.exec(m[1])?.slice(1).find(Boolean) ?? '') ?? '');
    const filas = [...xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map((r) => {
      const fila: string[] = [];
      for (const c of (r[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const letras = /^([A-Z]+)/.exec(atributo(c[1], 'r'))?.[1];
        const columna = letras ? [...letras].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : fila.length;
        if (columna > 200) continue;
        const tipo = atributo(c[1], 't');
        const valor = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? '')?.[1] ?? '';
        let texto: string;
        if (tipo === 's') texto = compartidos[Number(valor)] ?? '';
        else if (tipo === 'inlineStr') texto = textos(c[2] ?? '');
        else if (tipo === 'str') texto = desescapar(valor);
        else texto = valor && Number.isFinite(Number(valor)) ? String(Number(valor)) : desescapar(valor);
        while (fila.length < columna) fila.push('');
        fila[columna] = texto.trim();
      }
      return fila;
    });
    return { nombre: desescapar(atributo(m[1], 'name')), filas };
  });
}
