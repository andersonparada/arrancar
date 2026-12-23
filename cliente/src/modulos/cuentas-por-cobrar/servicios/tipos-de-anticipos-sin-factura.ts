import type { ClaseDeCartera, ClienteDeCartera, EncabezadoDeCartera } from './tipos-de-reportes-de-cartera';

export interface AnticiposSinFactura extends EncabezadoDeCartera {
  /** «Anticipos con servicio vencido sin factura» o, en una empresa no inscrita, «Anticipos por liquidar». */
  titulo: string;
  hoy: string;
  filas: (ClienteDeCartera & {
    id: string;
    recibo: string;
    clase: ClaseDeCartera;
    fechaDelCobro: string;
    contrato: string | null;
    fechaPactada: string;
    diasPasados: number | null;
    monto: string;
    facturado: string;
    conControl: string;
    devuelto: string;
    sinFactura: string;
    reciboDeAnticipo: string | null;
  })[];
  total: string;
  /** Los que aún no llegan a su fecha y no se incluyeron. */
  porLlegar: { anticipos: number; monto: string } | null;
}
