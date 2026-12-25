/** Cómo se escribe cada columna del Excel: el texto como viene; la fecha como fecha y el monto como número. */
export type TipoDeColumna = 'texto' | 'fecha' | 'monto' | 'entero';

export interface ColumnaDeHoja {
  titulo: string;
  tipo: TipoDeColumna;
}

/** El valor de una celda: las fechas en `AAAA-MM-DD` y los montos como texto con dos decimales; `null` = vacía. */
export type CeldaDeHoja = string | number | null;

export interface FilaDeHoja {
  celdas: CeldaDeHoja[];
  /** Sale en negrita: encabezados de sección y totales. */
  destacada?: boolean;
}

/** El contenido propio de un reporte, sin el encabezado de la empresa. */
export interface CuerpoDeHoja {
  columnas: ColumnaDeHoja[];
  filas: FilaDeHoja[];
}

export interface HojaDeReporte extends CuerpoDeHoja {
  empresa: string;
  nit: string | null;
  reporte: string;
  periodo: string;
  /** Lo que se filtró, además del período; los totales son solo de eso. */
  filtros: string[];
  /** El día en que se generó, `AAAA-MM-DD`. */
  generado: string;
  notas: string[];
}

/** La nota que llevan todas las copias para trabajar. */
export const NOTA_DE_COPIA = 'Copia para trabajar. No reemplaza el libro autorizado.';

export const columnaDe = (titulo: string, tipo: TipoDeColumna = 'texto'): ColumnaDeHoja => ({ titulo, tipo });
