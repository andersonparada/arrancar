export interface CierreSinFactura {
  empresaId: string;
  ventaId: string;
  certificacionId: string;
  motivo: string;
  constanciaArchivoId: string;
  autorizadaPor: string;
  autorizacionId: string;
}

export interface CierresSinFactura {
  /** @returns el id del cierre. */
  registrar(cierre: CierreSinFactura): Promise<string>;
  /** Nulo si la venta no se cerró o quien pregunta no la ve. */
  constanciaDe(ventaId: string): Promise<string | null>;
}
