/** Encuentra clientes en las filas de un Excel/CSV o en el texto leído de una foto. */
import { normalizar, soloDigitos } from './formato';

export interface ClienteImportado {
  nombre: string;
  cedula: string;
  celular: string;
  celular2: string;
  direccion: string;
  barrio: string;
  ciudad: string;
  notas: string;
}

type Campo = keyof ClienteImportado;

const VACIO: ClienteImportado = { nombre: '', cedula: '', celular: '', celular2: '', direccion: '', barrio: '', ciudad: '', notas: '' };

/** El orden importa: "celular alterno" debe revisarse antes que "celular". */
const TITULOS: [Campo, RegExp][] = [
  ['celular2', /(celular|telefono|tel|movil).*(alterno|2|otro)|alterno/],
  ['nombre', /^(nombres?( completo| del cliente| y apellidos?)?|cliente|apellidos y nombres?)$/],
  ['cedula', /^((numero de )?cedula|c\.?c\.?|documento|identificacion|no\.? documento)$/],
  ['celular', /^(celular( principal)?|telefono|tel\.?|movil|whatsapp|contacto|numero)$/],
  ['direccion', /^(direccion|dir\.?)$/],
  ['barrio', /^barrio$/],
  ['ciudad', /^(ciudad|municipio)$/],
  ['notas', /^(notas?|observaciones?)$/],
];

function limpiar(campo: Campo, valor: string): string {
  const texto = valor.trim().slice(0, campo === 'notas' ? 500 : 120);
  if (campo === 'cedula') return soloDigitos(texto).slice(0, 12);
  if (campo === 'celular' || campo === 'celular2') {
    const digitos = soloDigitos(texto);
    const local = digitos.length === 12 && digitos.startsWith('57') ? digitos.slice(2) : digitos;
    return local.slice(0, 10);
  }
  return texto;
}

export function desdeFilas(filas: string[][]): ClienteImportado[] {
  for (let i = 0; i < Math.min(filas.length, 15); i++) {
    const columnas = new Map<Campo, number>();
    filas[i].forEach((celda, j) => {
      const titulo = normalizar(celda ?? '').trim();
      const campo = TITULOS.find(([c, patron]) => !columnas.has(c) && patron.test(titulo))?.[0];
      if (campo) columnas.set(campo, j);
    });
    if (!columnas.has('nombre') || columnas.size < 2) continue;

    return filas
      .slice(i + 1)
      .map((fila) => {
        const cliente = { ...VACIO };
        for (const [campo, j] of columnas) cliente[campo] = limpiar(campo, fila[j] ?? '');
        return cliente;
      })
      // Se descartan las filas vacías y la fila de totales.
      .filter((c) => c.nombre && normalizar(c.nombre) !== 'total');
  }
  // Sin títulos reconocibles: cada fila se lee como una línea de texto.
  return desdeTexto(filas.map((f) => f.join('   ')).join('\n'));
}

export function desdeTexto(texto: string): ClienteImportado[] {
  const clientes: ClienteImportado[] = [];
  for (const linea of texto.split(/\r?\n/)) {
    // La plata no es ni cédula ni celular.
    let resto = linea.replace(/\$\s*[\d.,]+/g, ' ').replace(/\d+([.,]\d+)?\s*%/g, ' ');

    const celulares: string[] = [];
    resto = resto.replace(/(?<!\d)3\d{2}[ .-]?\d{3}[ .-]?\d{4}(?!\d)/g, (t) => {
      celulares.push(soloDigitos(t));
      return '  ';
    });
    const cedula = /(?<!\d)(\d{1,3}(?:[.,]\d{3}){1,3}|\d{5,10})(?!\d)/.exec(resto)?.[0] ?? '';

    const palabras = (resto.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,}(?:[ '][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*/g) ?? [])
      .map((p) => p.replace(/^(c\.?c|cc|cel|tel|nombre|cedula|cédula)\s+/i, '').trim());
    const nombre = palabras.sort((a, b) => b.split(' ').length - a.split(' ').length || b.length - a.length)[0] ?? '';

    const esTitulo = /nombre|c[eé]dula|celular|tel[eé]fono|direcci[oó]n|total/i.test(nombre);
    if (nombre.length < 3 || esTitulo || (!cedula && !celulares.length)) continue;
    clientes.push({ ...VACIO, nombre, cedula: limpiar('cedula', cedula), celular: celulares[0] ?? '', celular2: celulares[1] ?? '' });
  }
  return clientes;
}

export function desdeCsv(texto: string): string[][] {
  const limpio = texto.replace(/^﻿/, '');
  const primera = limpio.split(/\r?\n/, 1)[0] ?? '';
  const separador = [';', '\t', ','].sort((a, b) => primera.split(b).length - primera.split(a).length)[0];
  const filas: string[][] = [[]];
  let celda = '';
  let comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const x = limpio[i];
    if (comillas) {
      if (x === '"' && limpio[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (x === '"') comillas = false;
      else celda += x;
    } else if (x === '"') comillas = true;
    else if (x === separador || x === '\n') {
      filas[filas.length - 1].push(celda.trim());
      celda = '';
      if (x === '\n') filas.push([]);
    } else if (x !== '\r') celda += x;
  }
  filas[filas.length - 1].push(celda.trim());
  return filas.filter((f) => f.some(Boolean));
}

export type Problema = 'sin-nombre' | 'sin-cedula' | 'repetido' | null;

/** Dice cuáles no se pueden importar y por qué. */
export function revisar(clientes: ClienteImportado[], cedulasExistentes: string[]): Problema[] {
  const vistas = new Set(cedulasExistentes);
  return clientes.map((c) => {
    if (c.nombre.trim().length < 3) return 'sin-nombre';
    if (c.cedula.length < 5) return 'sin-cedula';
    if (vistas.has(c.cedula)) return 'repetido';
    vistas.add(c.cedula);
    return null;
  });
}
