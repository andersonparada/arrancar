/** Algo pendiente en otro módulo al cerrar el mes. Sin `nivel` solo avisa; `pide_motivo` exige escribir por qué. */
export interface AvisoDeCierreDeModulo {
  codigo: string;
  nivel?: 'aviso' | 'pide_motivo';
  /** Lo que se cuenta, en palabras: el texto del hallazgo es «etiqueta: cantidad». */
  etiqueta: string;
  cantidad: number;
  /** `null` si quien pregunta no debe ver el monto. */
  montoCentavos: number | null;
}
