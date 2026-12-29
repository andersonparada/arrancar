import type { TipoDeRespaldo } from '../../servicios/tipos-de-compensaciones';

/** El riesgo se dice antes de firmar, sin afirmar que bajo el umbral no lo haya (Decreto 20-2006, art. 20). */
export const NOTA_DE_RESPALDO =
  'Compensar no es pagar por banco: sin escritura pública, la SAT podría rechazar el gasto o el crédito del IVA de lo compensado. Consulte a su contador antes de firmar.';

export const notaDeRespaldo = (respaldo: TipoDeRespaldo): string | null =>
  respaldo === 'escritura_publica' ? null : NOTA_DE_RESPALDO;
