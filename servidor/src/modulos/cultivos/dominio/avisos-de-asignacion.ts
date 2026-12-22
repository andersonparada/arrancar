/** El aviso fijo al asignar un movimiento de Bancos o un documento sin factura (§3.4, corrección 3 del contador). */
export const AVISO_SIN_FACTURA =
  'Un costo sin factura o sin Factura Especial no es deducible del ISR. Si le pagó a un productor o trabajador no inscrito, debió emitir Factura Especial y retener IVA e ISR (Ley del IVA art. 52).';

/** El aviso al asignar un costo de antes de que empezara la contabilidad: su costo pudo entrar ya en la apertura. */
export const AVISO_ORIGEN_ANTERIOR_AL_INICIO =
  'Este gasto es de antes de que empezara la contabilidad. Si el costo de este ciclo ya se cargó en la apertura, no lo asigne de nuevo';
