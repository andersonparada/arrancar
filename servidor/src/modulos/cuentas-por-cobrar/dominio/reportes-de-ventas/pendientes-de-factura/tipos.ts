/** Lo que se lee para «Ventas pendientes de factura» (D3); el dinero en centavos. */
export interface VentaSinFacturaLeida {
  id: string;
  entregada: string;
  numero: string;
  caja: string;
  cliente: string;
  totalCentavos: number;
  clase: 'formal' | 'control';
  motivoDeControl: string | null;
  regimenIva: string;
  anulada: string | null;
  /** El fin de mes con que se ajustó la que esperaba su certificación. */
  ajustada: string | null;
  /** La factura con que se certificó la venta formal, aunque fuera después del corte. */
  certificada: FacturaDeLaVenta | null;
  lineas: LineaParaElIva[];
  devoluciones: DevolucionParaElIva[];
  /** Las facturas del Libro de ventas con que se ha ligado, también las anuladas. */
  facturas: FacturaDeLaVenta[];
}

export interface LineaParaElIva {
  id: string;
  tipo: string;
  claseFiscal: string;
  totalCentavos: number;
}

export interface DevolucionParaElIva {
  id: string;
  fecha: string;
  anulada: string | null;
  totalCentavos: number;
  porRegularizar: boolean;
  /** Sin IVA anotado si es de antes de guardarlo. */
  filas: { lineaId: string; montoCentavos: number; ivaCentavos: number | null }[];
}

export interface FacturaDeLaVenta {
  documentoId: string;
  /** «A-45». */
  factura: string;
  fecha: string;
  /** El mes del impuesto. */
  periodo: string;
  anulada: string | null;
}

export interface FacturaDelDiaLeida {
  factura: string;
  desde: string;
  hasta: string;
  totalCentavos: number;
  /** Lo que las ventas sumaban al registrarla. */
  ligadoCentavos: number;
  /** Lo que suman hoy, sin lo devuelto. */
  hoyCentavos: number;
  motivo: string | null;
}
