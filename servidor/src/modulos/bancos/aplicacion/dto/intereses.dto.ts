/** Una nota de intereses (H8): lo que dijo el banco y lo que acreditó. */
export interface InteresDelReporteDto {
  movimientoId: string;
  fecha: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  /** El número de la nota de crédito (H9); nulo solo si no lo tiene. */
  numero: number | null;
  referencia: string | null;
  /** En la moneda de la cuenta, igual que el ISR y el neto. */
  interesBruto: string;
  isrRetenido: string;
  /** Lo que acreditó el banco (el monto de la nota): bruto - ISR. */
  neto: string;
  moneda: string;
  /** Quetzales por unidad de `moneda` con que se registró la nota; `1` en quetzales. */
  tipoDeCambio: string;
  /** El equivalente de lo acreditado, tal como lo guardó la nota. */
  netoEnQuetzales: string;
  /** El ISR de la constancia del banco en quetzales (U-8); nulo si no se escribió. */
  isrConstanciaEnQuetzales: string | null;
  /** El ISR en quetzales: el de la constancia si lo hay; si no, el de la nota llevado al tipo de la nota (V-11). */
  isrRetenidoEnQuetzales: string;
  /** El ISR de la nota al tipo de la nota, sin tomar en cuenta la constancia. */
  isrCalculadoEnQuetzales: string;
  /** Constancia menos cálculo, en quetzales; nulo si no hay constancia. Lo que cuadra contra la constancia del banco. */
  diferenciaDelIsrEnQuetzales: string | null;
  /** Neto más ISR en quetzales: así el bruto de la constancia siempre cuadra al centavo con lo acreditado. */
  interesBrutoEnQuetzales: string;
}

/** Una nota como la lee la base: sin los equivalentes que calcula el reporte. */
export type InteresCrudo = Omit<
  InteresDelReporteDto,
  'isrRetenidoEnQuetzales' | 'interesBrutoEnQuetzales' | 'isrCalculadoEnQuetzales' | 'diferenciaDelIsrEnQuetzales'
>;

/** Los totales de una cuenta: para conciliar con la constancia de retención que da cada banco. */
export interface InteresesDeUnaCuentaDto {
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  moneda: string;
  cantidad: number;
  /** En la moneda de la cuenta. */
  interesBruto: string;
  isrRetenido: string;
  neto: string;
  interesBrutoEnQuetzales: string;
  isrRetenidoEnQuetzales: string;
  netoEnQuetzales: string;
}

/** Los totales de una moneda, en esa moneda. */
export interface InteresesDeUnaMonedaDto {
  moneda: string;
  cantidad: number;
  interesBruto: string;
  isrRetenido: string;
  neto: string;
}

export interface ReporteDeInteresesDto {
  desde: string;
  hasta: string;
  cuentaBancariaId: string | null;
  totalDeNotas: number;
  /** Los tres totales de abajo son en quetzales (la suma de los equivalentes): nunca se suman monedas distintas. */
  interesBruto: string;
  isrRetenido: string;
  neto: string;
  /** Los totales de cada moneda en la suya, quetzales primero. */
  porMoneda: InteresesDeUnaMonedaDto[];
  /** Notas de un concepto de intereses que no tienen el bruto y el ISR (por ejemplo, reclasificadas): faltan en el reporte. */
  notasSinDatos: number;
  porCuenta: InteresesDeUnaCuentaDto[];
  /** De la más antigua a la más reciente. */
  intereses: InteresDelReporteDto[];
}

export interface FiltroDeIntereses {
  desde: string;
  hasta: string;
  cuentaBancariaId?: string;
}
