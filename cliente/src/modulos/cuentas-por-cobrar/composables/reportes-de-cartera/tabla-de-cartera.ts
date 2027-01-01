import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';

/** La forma común de los ocho reportes: con ella se dibujan la tabla, las tarjetas del celular y el papel. */
export type TipoDeCelda = 'texto' | 'fecha' | 'dinero' | 'entero' | 'detalle';

export interface ColumnaDeCartera {
  clave: string;
  titulo: string;
  tipo: TipoDeCelda;
}

export type Celda = string | number | null | undefined;

export interface FilaDeCartera {
  celdas: Record<string, Celda>;
  esTotal?: boolean;
}

export interface SeccionDeCartera {
  titulo: string | null;
  filas: FilaDeCartera[];
}

export interface CifraDeCartera {
  etiqueta: string;
  valor: string;
  destacado?: boolean;
}

export interface TablaDeCartera {
  /** Solo si el servidor le pone otro nombre al reporte en esta empresa. */
  titulo?: string;
  /** Lo que identifica el reporte en papel: corte o período y filtros. */
  lineas: string[];
  avisos: string[];
  totales: CifraDeCartera[];
  columnas: ColumnaDeCartera[];
  /** En el celular, solo estas columnas y en este orden (la primera es el título de la tarjeta). */
  enCelular?: string[];
  secciones: SeccionDeCartera[];
  /** Totales por forma, medio o cuenta. */
  resumenes: { titulo: string; cifras: CifraDeCartera[] }[];
  /** Una sección con sus propias columnas, al final: no se suma con las demás. */
  aparte?: { titulo: string; notas: string[]; columnas: ColumnaDeCartera[]; filas: FilaDeCartera[] };
}

const columnaDe =
  (tipo: TipoDeCelda) =>
  (clave: string, titulo: string): ColumnaDeCartera => ({ clave, titulo, tipo });

export const texto = columnaDe('texto');
export const fecha = columnaDe('fecha');
export const dinero = columnaDe('dinero');
export const entero = columnaDe('entero');

export const cifra = (etiqueta: string, monto: string, destacado = false): CifraDeCartera => ({
  etiqueta,
  valor: formatearMonto(monto),
  destacado,
});

export const NOMBRES_DE_CLASE = { formal: 'Formal', control: 'Control' } as const;

export const filasDe = <Fila extends object>(filas: Fila[], celdas: (fila: Fila) => FilaDeCartera['celdas']) =>
  filas.map((fila): FilaDeCartera => ({ celdas: celdas(fila) }));

export const columnasDeTarjeta = ({ columnas, enCelular }: TablaDeCartera): ColumnaDeCartera[] =>
  enCelular ? enCelular.flatMap((clave) => columnas.filter((columna) => columna.clave === clave)) : columnas;

export const sinFilas = (tabla: TablaDeCartera): boolean => tabla.secciones.every(({ filas }) => !filas.length);

const vacia = (celda: Celda): celda is null | undefined | '' => celda === null || celda === undefined || celda === '';

const FORMATOS: Record<TipoDeCelda, (celda: string | number) => string> = {
  texto: String,
  detalle: String,
  fecha: (celda) => formatearFecha(String(celda)),
  dinero: (celda) => formatearMonto(celda),
  entero: (celda) => Number(celda).toLocaleString('es-GT'),
};

/** Lo que se ve en una celda; en las filas de total, lo vacío queda en blanco. */
export function formatearCeldaDeCartera(celda: Celda, { tipo }: ColumnaDeCartera, esTotal = false): string {
  if (vacia(celda)) return esTotal ? '' : '—';
  return FORMATOS[tipo](celda);
}

export const esNumerica = ({ tipo }: ColumnaDeCartera): boolean => tipo === 'dinero' || tipo === 'entero';
