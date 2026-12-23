/** Un descarte vigente de una línea marcada al que puede faltarle la causa o el concepto de gasto. */
export interface DescartePorCompletar {
  descarteId: string;
  lineaId: string;
  documento: string;
  numeroDeLinea: number;
  fechaEmision: string;
  costoCentavos: number;
  conceptoDeCompraId: string;
  motivo: string;
  causa: string | null;
}

/** Un costo vigente de un bien de control que no dice a qué gasto va. */
export interface CostoPorCompletar {
  costoId: string;
  activoId: string;
  codigoDelActivo: string;
  fecha: string;
  montoCentavos: number;
  claseDeCosto: string;
  /** Con qué concepto se compró; `null` en un costo manual. */
  conceptoDeCompraId: string | null;
}

export interface ConsultasPorCompletar {
  /** Sin concepto y con causa distinta de «saldos iniciales». */
  descartes(): Promise<DescartePorCompletar[]>;
  /** Manuales con procedencia, o de una línea marcada. */
  costos(): Promise<CostoPorCompletar[]>;
}
