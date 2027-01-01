/** De qué está hecha la tabla de un reporte. */
export type TipoDeColumna = 'texto' | 'fecha' | 'numero' | 'monto';
export interface ColumnaDeReporte {
  titulo: string;
  tipo: TipoDeColumna;
}

/** Las fechas van en `AAAA-MM-DD`; cantidades y montos, como texto decimal. */
export type CeldaDeReporte = string | null;

/** Qué órdenes trae «Pedido, recibido y facturado». */
export const CUALES_ORDENES = ['pendientes', 'atrasadas', 'todas'] as const;
export type CualesOrdenes = (typeof CUALES_ORDENES)[number];
