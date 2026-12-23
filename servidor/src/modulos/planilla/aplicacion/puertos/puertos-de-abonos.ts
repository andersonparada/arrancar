import type { AbonoRegistrado } from '../../dominio/abonos/abono.js';

/** El pago de un reintegro que esperaba: desde ahora está vigente. */
export interface PagoDelAbono {
  forma: 'transferencia' | 'cheque';
  movimientoId: string;
  pagadoPor: string;
  fechaDePago: string;
}

/** Guarda y recupera los abonos y reintegros de un descuento; la seguridad por alcance (RLS) limita lo que se ve. */
export interface RepositorioDeAbonos {
  /** Guarda el abono con la empresa, la localidad y el grupo del descuento (la llave los exige). */
  agregar(
    abono: AbonoRegistrado,
    ubicacion: { empresaId: string; localidadId: string; grupoDePagoId: string },
  ): Promise<void>;
  /** Lo busca con la fila bloqueada hasta el final de la transacción. */
  bloquear(abonoId: string): Promise<AbonoRegistrado | null>;
  anular(abonoId: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  listarDe(descuentoId: string): Promise<AbonoRegistrado[]>;
  pagar(abonoId: string, pago: PagoDelAbono): Promise<void>;
  /** ¿El movimiento de Bancos respalda un abono o reintegro vigente? Sin importar lo que quien pregunta pueda ver. */
  respaldaAlguno(movimientoId: string): Promise<boolean>;
}
