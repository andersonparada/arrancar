/** Lo mínimo de una fila que se puede anular con su motivo (abono, reintegro o condonación). */
export interface Movimiento {
  id: string;
  estado: string;
  motivo: string;
  fechaDeAnulacion?: string | null;
  motivoDeAnulacion?: string | null;
}
