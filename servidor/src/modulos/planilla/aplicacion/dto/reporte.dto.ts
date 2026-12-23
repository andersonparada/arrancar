import type { EmpresaParaImprimir } from './impresion.dto.js';

/** Cómo se muestra y se exporta una columna: el dinero sale como texto con dos decimales. */
export type TipoDeColumna = 'texto' | 'entero' | 'dinero' | 'fecha';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumna;
}

export type CeldaDeReporte = string | number | null;

/** Una fila del reporte: una celda por cada columna, por su clave. */
export type FilaDeReporte = Record<string, CeldaDeReporte>;

/** El período que se pide; los reportes por mes toman los meses que toca. Siempre `AAAA-MM-DD`. */
export interface FiltroDeReporte {
  desde: string;
  hasta: string;
  /** Solo en «Anticipos por pagar»: únicamente los que pasaron el plazo. */
  soloAtrasados?: boolean | undefined;
}

/** El período y si quien pide ve los embargos (`planilla.embargos.ver`): sin verlos no salen ni se suman. */
export interface FiltroReservado extends FiltroDeReporte {
  verEmbargos: boolean;
}

/**
 * Una parte del reporte con sus propias columnas, que **no se suma** a los totales del reporte (por ejemplo, los retiros
 * de efectivo abiertos de «Sueldos pagados y por pagar»).
 */
export interface SeccionDeReporte {
  clave: string;
  titulo: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  notas: string[];
  /** El subtotal de la sección; sin él la sección no suma nada. */
  totales?: FilaDeReporte | null;
}

/** Un reporte de la sección Reportes (`docs/modulos/diseno-planilla.md` §13), listo para mostrar o exportar. */
export interface ReporteTabular {
  clave: string;
  titulo: string;
  empresa: EmpresaParaImprimir;
  desde: string;
  hasta: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  /** La suma de las columnas de dinero que se suman; `null` si el reporte no suma nada. */
  totales: FilaDeReporte | null;
  /** Secciones aparte, que no entran en `totales`. */
  secciones: SeccionDeReporte[];
  /** Aclaraciones para quien lee el reporte (qué cuenta, qué no, y desde dónde se ve). */
  notas: string[];
}
