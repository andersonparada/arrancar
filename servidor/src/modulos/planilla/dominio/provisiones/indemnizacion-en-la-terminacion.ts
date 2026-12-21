/** Lo que decide si la provisión de indemnización se libera al liquidar una relación (decisión del 2026-12-15, punto 8). */
export interface TerminacionDeLaRelacion {
  /** `renuncia`, `despido_injustificado`, `fin_de_plazo_u_obra`…; la que guarda la relación. */
  causaDeFin: string;
  tipoDeContrato: 'indefinido' | 'plazo_fijo' | 'obra_determinada';
  /** La relación forma cadena de antigüedad con otras: un plazo fijo renovado se vuelve indefinido (CT art. 26). */
  formaCadena: boolean;
  /** La misma planilla paga indemnización: primero la carga y se libera solo el sobrante. */
  laPlanillaLaPaga: boolean;
  /** La empresa indemniza siempre (voluntad, reglamento o pacto colectivo). */
  indemnizaEnTodaTerminacion: boolean;
}

/**
 * Se libera solo cuando la causa no da derecho a indemnización: renuncia (CT art. 83), fin de un plazo fijo u obra que no
 * forma cadena, o cuando la misma planilla la paga. Con despido sin causa o indirecto (arts. 78, 79 y 82; Constitución
 * art. 110), justificado (se puede reclamar, art. 260), mutuo acuerdo, muerte (prestación post mortem, Constitución art.
 * 102 p), causa desconocida o un plazo fijo que forma cadena, la deuda sigue viva y se retiene para el ajuste del cierre.
 * La tabla viene de la ley y no se configura; solo la empresa que indemniza siempre la retiene en toda terminación.
 */
export function indemnizacionSeLibera(terminacion: TerminacionDeLaRelacion): boolean {
  if (terminacion.indemnizaEnTodaTerminacion) return false;
  if (terminacion.laPlanillaLaPaga || terminacion.causaDeFin === 'renuncia') return true;
  const venceElPlazo = terminacion.causaDeFin === 'fin_de_plazo_u_obra' && terminacion.tipoDeContrato !== 'indefinido';
  return venceElPlazo && !terminacion.formaCadena;
}
