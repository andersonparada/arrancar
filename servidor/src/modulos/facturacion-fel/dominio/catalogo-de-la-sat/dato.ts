/** Un dato que sale de la SAT: desde cuándo rige, de dónde se tomó y si ya se cotejó contra la fuente oficial. */
export interface DatoDeLaSat {
  vigenteDesde: string | null;
  vigenteHasta: string | null;
  fuente: string;
  cotejo: 'confirmado' | 'por_confirmar';
  cotejadoEn: string | null;
}

export const FUENTE_DE_ESQUEMAS = 'cat SAT, esquema 0.2.0 (2020), repositorio fel-sat-gob-gt/cat';
export const FUENTE_DE_FRASES = 'cat SAT, frases 0.2.0 (04/02/2020)';
export const FUENTE_DEL_DISENO = 'Diseño de Factura electrónica (28/12/2026)';

/** Todo dato nace por confirmar: solo el cotejo con la fuente oficial vigente (paso R1) lo cambia. */
export const porConfirmar = (fuente: string): DatoDeLaSat => ({
  vigenteDesde: null,
  vigenteHasta: null,
  fuente,
  cotejo: 'por_confirmar',
  cotejadoEn: null,
});

/** La versión del dato que rige en `dia` (`aaaa-mm-dd`), o `null`. Las vigencias de un dato no se cruzan. */
export function vigenteEl<D extends DatoDeLaSat>(versiones: readonly D[], dia: string): D | null {
  const rige = ({ vigenteDesde, vigenteHasta }: D) => (vigenteDesde ?? dia) <= dia && (vigenteHasta ?? dia) >= dia;
  return versiones.find(rige) ?? null;
}
