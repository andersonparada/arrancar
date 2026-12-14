import type { ConceptoDePuestoDto } from '../aplicacion/dto/puesto.dto.js';

/** Los conceptos de un puesto en una celda de Excel: `Jornal; Destajo (35.0000)`. Solo informa: no se importa. */
export function textoDeLosConceptos(conceptos: readonly ConceptoDePuestoDto[]): string {
  return conceptos.map(({ nombre, valor }) => (valor === null ? nombre : `${nombre} (${valor})`)).join('; ');
}
