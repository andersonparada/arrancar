import { deCentavos } from '../../../core/compartido/dominio/centavos.js';

/** Cómo se muestra y se exporta una columna: el dinero, las cantidades y los porcentajes viajan como texto. */
export type TipoDeColumna = 'texto' | 'entero' | 'dinero' | 'cantidad' | 'porcentaje' | 'fecha' | 'mes';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumna;
}

export type CeldaDeReporte = string | number | null;
export type FilaDeReporte = Record<string, CeldaDeReporte>;

/** Una parte del reporte con sus propias columnas. */
export interface SeccionDeReporte {
  clave: string;
  titulo: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  totales: FilaDeReporte | null;
}

/** El cuerpo que arma cada reporte; la empresa y el período los pone quien lo pide. */
export interface CuerpoDeReporte {
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  totales: FilaDeReporte | null;
  secciones: SeccionDeReporte[];
  notas: string[];
  /** Las recetas con lotes en el período, para filtrar; solo en el de rendimiento. */
  recetas?: { id: string; nombre: string }[];
}

export interface ReporteDeProduccion extends CuerpoDeReporte {
  clave: string;
  titulo: string;
  empresa: { nombre: string; nit: string | null };
  desde: string;
  hasta: string;
}

export const columna = (clave: string, titulo: string, tipo: TipoDeColumna = 'texto'): ColumnaDeReporte => ({
  ...{ clave, titulo, tipo },
});

export const dinero = (clave: string, titulo: string) => columna(clave, titulo, 'dinero');
export const cantidad = (clave: string, titulo: string) => columna(clave, titulo, 'cantidad');

const DIEZMILESIMAS = 10_000;

/** Las cantidades se suman en diezmilésimas, sin coma flotante. */
export const aDiezmilesimas = (texto: string): number => Math.round(Number(texto) * DIEZMILESIMAS);

/** Sin los ceros que sobran: `98.0000` es «98». */
export const comoCantidad = (diezmilesimas: number): string => String(diezmilesimas / DIEZMILESIMAS);

export const comoDinero = (centavos: number): string => deCentavos(centavos);

export const porcentajeDe = (parte: number, total: number): string | null =>
  total === 0 ? null : ((parte * 100) / total).toFixed(1);

/** La suma de las columnas de dinero; nulo sin filas o sin columnas de dinero. */
export function totalesDeDinero(columnas: ColumnaDeReporte[], filas: FilaDeReporte[]): FilaDeReporte | null {
  const sumadas = columnas.filter((c) => c.tipo === 'dinero');
  if (filas.length === 0 || sumadas.length === 0) return null;
  const suma = (clave: string) => filas.reduce((total, fila) => total + Math.round(Number(fila[clave] ?? 0) * 100), 0);
  return Object.fromEntries(sumadas.map((c) => [c.clave, comoDinero(suma(c.clave))]));
}
