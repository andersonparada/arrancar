/** Cómo se dibuja un reporte en pantalla y en papel: columnas, filas y totales, sin nada de Vue. */

export type TipoDeCelda = 'texto' | 'monto' | 'numero' | 'fecha' | 'mes';

export interface ColumnaDeReporte {
  clave: string;
  texto: string;
  tipo: TipoDeCelda;
}

/** Una tabla del reporte; `pie` es la fila de total y `resaltadas` los números de fila (desde 0) que piden atención. */
export interface SeccionDeReporte {
  titulo?: string;
  columnas: ColumnaDeReporte[];
  filas: object[];
  pie?: object;
  resaltadas?: number[];
}

export interface TotalDeReporte {
  etiqueta: string;
  valor: string | number;
  tipo: 'monto' | 'numero' | 'texto';
}

export interface ResultadoDeReporte {
  /** Lo que el servidor decidió (el corte real, el aviso de meses) y no está en los filtros. */
  lineas: string[];
  totales: TotalDeReporte[];
  secciones: SeccionDeReporte[];
  nota?: string;
}

/** Una columna: su clave en la fila, su título y cómo se muestra. */
export const columna = (clave: string, texto: string, tipo: TipoDeCelda = 'texto'): ColumnaDeReporte => ({
  clave,
  texto,
  tipo,
});

/** Los filtros de un reporte se escriben como texto; vacío es «sin filtrar». */
export type FiltrosDeReporte = Record<string, string>;

export interface OpcionDeFiltro {
  valor: string;
  texto: string;
}

/** Qué se le pide al usuario en cada filtro; `catalogo` dice de dónde salen las opciones. */
export interface CampoDeFiltro {
  clave: string;
  etiqueta: string;
  tipo: 'corte' | 'mes' | 'fecha' | 'texto' | 'numero' | 'opciones' | 'catalogo';
  catalogo?: 'clase' | 'localidad' | 'departamento';
  opciones?: OpcionDeFiltro[];
  ayuda?: string;
  requerido?: boolean;
}

export interface DefinicionDeReporte {
  clave: string;
  /** La ruta del servidor y de la pantalla (`/activos-fijos/reportes/<ruta>`). */
  ruta: string;
  titulo: string;
  descripcion: string;
  campos: CampoDeFiltro[];
}
