import { deCentavos } from '../../../core/compartido/dominio/centavos.js';

/**
 * La forma común de los reportes de ventas y caja: secciones con sus columnas y filas, totales y notas. Pantalla,
 * impresión y Excel salen de lo mismo, así que un reporte nuevo no necesita una pantalla nueva. El dinero viaja como
 * texto en las filas y en los totales.
 */
export type TipoDeDato = 'texto' | 'entero' | 'decimal' | 'fecha' | 'siNo';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeDato;
}

export type FilaDeReporte = Record<string, string | number | boolean | null>;

export interface SeccionDeReporte {
  clave: string;
  titulo: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
}

export interface TotalDeReporte {
  clave: string;
  etiqueta: string;
  valor: string;
}

export interface ReporteDeVentasDto {
  titulo: string;
  /** Nulo en los reportes a una fecha. */
  desde: string | null;
  hasta: string;
  /** La línea de filtros que se imprime bajo el título. */
  filtros: string;
  /** Quien lo pide no ve todas las cajas: los totales no son de toda la empresa. */
  parcial: boolean;
  notas: string[];
  totales: TotalDeReporte[];
  secciones: SeccionDeReporte[];
}

/** Lo que un armador produce; el caso de uso le pone el período, los filtros y la marca. */
export type CuerpoDeReporte = Pick<ReporteDeVentasDto, 'totales' | 'secciones'> & { notas?: string[] };

const columnaDe =
  (tipo: TipoDeDato) =>
  (clave: string, titulo: string): ColumnaDeReporte => ({ clave, titulo, tipo });

export const texto = columnaDe('texto');
export const entero = columnaDe('entero');
export const dinero = columnaDe('decimal');
export const fecha = columnaDe('fecha');
export const siNo = columnaDe('siNo');

export const totalDinero = (clave: string, etiqueta: string, centavos: number): TotalDeReporte => ({
  clave,
  etiqueta,
  valor: deCentavos(centavos),
});

export const totalEntero = (clave: string, etiqueta: string, valor: number): TotalDeReporte => ({
  clave,
  etiqueta,
  valor: String(valor),
});

export const suma = <T>(filas: readonly T[], de: (fila: T) => number): number =>
  filas.reduce((total, fila) => total + de(fila), 0);

/** Agrupa conservando el orden en que aparece cada grupo. */
export function agrupar<T>(filas: readonly T[], clave: (fila: T) => string): [string, T[]][] {
  const grupos = new Map<string, T[]>();
  for (const fila of filas) {
    const grupo = grupos.get(clave(fila));
    if (grupo) grupo.push(fila);
    else grupos.set(clave(fila), [fila]);
  }
  return [...grupos];
}

/** Días completos entre dos fechas `AAAA-MM-DD`. */
export const diasEntre = (desde: string, hasta: string): number =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
