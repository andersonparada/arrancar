/** Algo pendiente en otro módulo que conviene ver antes de cerrar el mes. */
export interface AvisoDeCierreDeModulo {
  codigo: string;
  /** Lo que se cuenta, en palabras: el texto del hallazgo es «etiqueta: cantidad». */
  etiqueta: string;
  cantidad: number;
  /** `null` si quien pregunta no debe ver el monto. */
  montoCentavos: number | null;
  /** Quien cierra tiene que escribir un motivo (lo que ya no se arregla después en su año). */
  pideMotivo?: boolean;
}
