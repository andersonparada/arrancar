import { NOMBRES_DE_ESPECIE, type Especie } from '../especies';
import { NOMBRES_DE_PROPIEDAD, nombreDeCategoria } from '../animales/textos-de-animales';
import type { Propiedad } from '../../servicios/animales.api';

/** Cómo se muestra cada columna: las fechas, los enteros y los decimales llevan el formato de la empresa. */
export type TipoDeColumna = 'texto' | 'fecha' | 'entero' | 'decimal' | 'porcentaje' | 'siNo' | 'monto';

export interface ColumnaDeVista {
  clave: string;
  titulo: string;
  tipo: TipoDeColumna;
}

export type CeldaDeVista = string | number | boolean | null | undefined;

/** `total` y `subtotal` se ven en negrita; `alerta` marca lo que el operador debe revisar. */
export type TonoDeFila = 'total' | 'subtotal' | 'alerta';

export interface FilaDeVista {
  celdas: Record<string, CeldaDeVista>;
  tono?: TonoDeFila;
}

export interface SeccionDeVista {
  titulo: string | null;
  columnas: ColumnaDeVista[];
  filas: FilaDeVista[];
  /** Lo que se dice cuando la sección no tiene filas (si no se dice nada, la sección no se muestra vacía). */
  vacio?: string;
}

export interface CifraDeVista {
  etiqueta: string;
  valor: string;
  destacada?: boolean;
}

/** Un reporte ya traducido a lo que se pinta: avisos, cifras y secciones de tabla. Sin Vue ni formato. */
export interface VistaDeReporte {
  /** Líneas propias del reporte para el encabezado de impresión (el conteo y la finca que se mira). */
  encabezado?: string[];
  avisos: string[];
  cifras: CifraDeVista[];
  secciones: SeccionDeVista[];
}

/** Atajo para declarar columnas: `col('cabezas', 'Cabezas', 'entero')`. */
export const col = (clave: string, titulo: string, tipo: TipoDeColumna = 'texto'): ColumnaDeVista => ({
  clave,
  titulo,
  tipo,
});

export const fila = (celdas: FilaDeVista['celdas'], tono?: TonoDeFila): FilaDeVista =>
  tono ? { celdas, tono } : { celdas };

/** «Solo las fincas asignadas»: el reporte se recortó a las fincas que el operador ve (§13). */
export const AVISO_DE_ALCANCE = 'Solo las fincas asignadas: las cifras no incluyen las demás fincas de la empresa.';

export const avisosDeAlcance = (soloFincasAsignadas: boolean): string[] =>
  soloFincasAsignadas ? [AVISO_DE_ALCANCE] : [];

/** Una clave del servidor legible: «robo_o_extravio» pasa a «Robo o extravio». */
export function legible(valor: string | null | undefined): string {
  if (!valor) return '';
  const texto = valor.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const nombreDeEspecie = (especie: Especie): string => NOMBRES_DE_ESPECIE[especie] ?? legible(especie);

export const nombreDePropiedad = (propiedad: Propiedad): string =>
  NOMBRES_DE_PROPIEDAD[propiedad] ?? legible(propiedad);

export const categoriaLegible = (categoria: string | null): string => (categoria ? nombreDeCategoria(categoria) : '');

/** Las filas de una sección solo se pintan si hay algo: una sección sin filas ni mensaje se descarta. */
export const conFilas = (secciones: SeccionDeVista[]): SeccionDeVista[] =>
  secciones.filter((seccion) => seccion.filas.length > 0 || seccion.vacio);

/** Cuántas veces se repite una cifra entera, con su singular o plural: `plural(3, 'animal', 'animales')`. */
export const plural = (cantidad: number, singular: string, varios: string): string =>
  `${cantidad.toLocaleString('es-GT')} ${cantidad === 1 ? singular : varios}`;

/** Un número entero con separador de miles. */
export const enteroTexto = (valor: number): string => valor.toLocaleString('es-GT');
