/** Colores de la marca: verde azulado oscuro con coral. */
export const marca = {
  noche: '#0B232D',
  oscuro: '#12323F',
  medio: '#1B4857',
  suave: '#9CC0CA',
  claro: '#F2F7F8',
  coral: '#FF6F61',
  durazno: '#FFB08A',
  menta: '#4ED8C0',
  ambar: '#FFC857',
  arena: '#F6F1EA',
} as const;

/** Texto oscuro que se lee bien sobre el coral. */
export const SOBRE_CORAL = '#33100D';

/** Degradado coral de tarjetas destacadas, botones y barras. */
export const degradadoCoral: [string, string] = [marca.durazno, marca.coral];
export const degradadoMenta: [string, string] = ['#A6F3E3', marca.menta];
export const degradadoAmbar: [string, string] = ['#FFE49E', marca.ambar];

/** Texto oscuro para las tarjetas de menta y ámbar. */
export const SOBRE_CLARO = '#102A31';

export interface Colores {
  fondo: string;
  tarjeta: string;
  texto: string;
  textoSuave: string;
  textoSobrePrimario: string;
  primario: string;
  acento: string;
  borde: string;
  suave: string;
  campo: string;
  degradado: [string, string];
  verde: string;
  verdeFondo: string;
  amarillo: string;
  amarilloFondo: string;
  rojo: string;
  rojoFondo: string;
  esOscuro: boolean;
}

export const coloresClaros: Colores = {
  fondo: marca.arena,
  tarjeta: '#FFFFFF',
  texto: marca.oscuro,
  textoSuave: '#4C6D77',
  textoSobrePrimario: '#FFFFFF',
  primario: marca.oscuro,
  acento: '#C8453A',
  borde: '#E4DACB',
  suave: '#EFE6D9',
  campo: '#FFFFFF',
  degradado: [marca.oscuro, marca.medio],
  verde: '#1B7A55',
  verdeFondo: '#E0F4EA',
  amarillo: '#855D00',
  amarilloFondo: '#FCF0CF',
  rojo: '#B4234F',
  rojoFondo: '#FCE4EC',
  esOscuro: false,
};

export const coloresOscuros: Colores = {
  fondo: '#0D2933',
  tarjeta: '#184352',
  texto: '#F4FAFB',
  textoSuave: marca.suave,
  textoSobrePrimario: '#33100D',
  primario: '#FF8B76',
  acento: '#FF9C85',
  borde: '#25505F',
  suave: '#1F4B5A',
  campo: '#12343F',
  degradado: [marca.noche, '#143947'],
  verde: '#7FE0B0',
  verdeFondo: '#13443A',
  amarillo: '#FFD778',
  amarilloFondo: '#463A19',
  rojo: '#FF9DB8',
  rojoFondo: '#4F2336',
  esOscuro: true,
};

export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

export const radio = { s: 10, m: 14, l: 20, completo: 999 } as const;

export const letra = {
  mini: 13,
  pequena: 15,
  normal: 17,
  grande: 20,
  titulo: 24,
  enorme: 32,
} as const;

/** Altura mínima de cualquier área táctil. */
export const TOQUE_MINIMO = 52;
