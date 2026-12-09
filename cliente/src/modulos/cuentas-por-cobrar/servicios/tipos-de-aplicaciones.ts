/** Lo que la API de aplicaciones de notas devuelve; el dinero viaja como texto con dos decimales. */

/** Un documento con saldo dentro del resumen de un cliente (factura por cobrar o nota con saldo libre). */
export interface SaldoDeDocumento {
  id: string;
  tipo: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  vencimiento: string | null;
  total: string;
  saldo: string;
  /** Es una venta de control: solo se cruza con documentos de control, y los fiscales con fiscales. */
  deControl: boolean;
  vencido: boolean;
}

/** Lo que el cliente debe y lo que tiene a favor, con el detalle de los documentos que aún tienen saldo. */
export interface SaldosDelCliente {
  clienteId: string;
  corte: string;
  deuda: string;
  aFavor: string;
  neto: string;
  cargos: SaldoDeDocumento[];
  abonos: SaldoDeDocumento[];
}

/** Lo que una nota rebajó de una factura. */
export interface AplicacionDeNota {
  id: string;
  abonoId: string;
  cargoId: string;
  clienteId: string;
  monto: string;
  fecha: string;
  vigente: boolean;
  abono: string;
  cargo: string;
  /** La que se hizo sola al registrar la nota sobre su factura: el servidor no deja quitarla. */
  automatica: boolean;
}

/** Lo que se manda para aplicar una nota: cuánto rebaja de cada factura. */
export interface SolicitudDeAplicacion {
  aplicaciones: { cargoId: string; monto: string }[];
}
