/** Los eventos de «Compras ya pagadas» (LC-DP). Todo en centavos de quetzal. */

export interface DatosDePagoDeCompra {
  pagoId: string;
  empresaId: string;
  documentoId: string;
  proveedorId: string;
  serie: string | null;
  numero: string;
  /** `AAAA-MM-DD`: la emisión de la factura, que dice si su partida se asentó en el inicio de la empresa. */
  fechaDeEmision: string;
  sentido: 'pago' | 'devolucion';
  forma: 'efectivo' | 'banco' | 'propietario' | 'por_aclarar' | 'contador';
  /** `AAAA-MM-DD`: el día en que se entregó o se recibió el dinero. */
  fecha: string;
  montoCentavos: number;
  /** De `montoCentavos`, lo que era retención y no se practicó. */
  retencionNoPracticadaCentavos: number;
  tratoDeLaRetencion: 'absorbida' | 'por_cobrar' | null;
  /** El movimiento de Bancos que paga o devuelve, con el concepto y el tercero que tenía al enlazarlo. */
  movimientoBancario: { movimientoId: string; conceptoId: string; terceroId: string | null } | null;
  /** Efectivo de una empresa con Ventas y cobros: sale del dinero guardado. */
  conDineroGuardado: boolean;
  /** Solo al aclarar: la fecha del «No sé todavía», que dice si su partida llegó a la transitoria. */
  fechaDelPagoAclarado?: string;
}

export interface DatosDeBajaDePagoDeCompra {
  pagoId: string;
  empresaId: string;
  documentoId: string;
  /** Desde qué día cuenta la baja: el del pago que se quita (la de la devolución de lo absorbido, hoy). */
  fecha: string;
}

/** La factura anulada ya no deja la pérdida de la retención que se absorbió: vuelve a Proveedores. */
export interface DatosDeRetencionAbsorbidaRevertida extends DatosDeBajaDePagoDeCompra {
  proveedorId: string;
  montoCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'libro-de-compras.pago_registrado': DatosDePagoDeCompra;
    /** El pago que quedó en «No sé todavía» se aclaró: la partida lo saca de la transitoria. */
    'libro-de-compras.pago_aclarado': DatosDePagoDeCompra;
    'libro-de-compras.pago_anulado': DatosDeBajaDePagoDeCompra;
    'libro-de-compras.retencion_absorbida_revertida': DatosDeRetencionAbsorbidaRevertida;
    /** Se quitó el pago de una factura anulada: la devolución de la pérdida a Proveedores ya no va. */
    'libro-de-compras.retencion_absorbida_anulada': DatosDeBajaDePagoDeCompra;
  }
}

export {};
