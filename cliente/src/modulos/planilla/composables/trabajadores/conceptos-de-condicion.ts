import type { Concepto } from '../../servicios/conceptos.api';
import type { ConceptoEnEdicion } from '../puestos/edicion-de-puesto';

/** ¿Es un ingreso en especie (alimentos del campo o ventaja económica)? Exige la fecha en que la persona lo aceptó. */
export const esEspecie = (concepto: Pick<Concepto, 'naturaleza'>): boolean =>
  ['especie_alimentos_campo', 'ventaja_economica'].includes(concepto.naturaleza);

/** La especie de alimentos del campo solo se admite en una condición de actividad agrícola (Constitución, art. 102 d). */
const soloAgricola = (concepto: Pick<Concepto, 'naturaleza'>): boolean =>
  concepto.naturaleza === 'especie_alimentos_campo';

/**
 * Los conceptos del catálogo que se pueden sumar a la condición de una persona, por nombre: ingresos activos que no
 * calcula el motor (con la especie, que el puesto no propone) y el ISR retenido. Los alimentos del campo solo se
 * ofrecen en actividad agrícola. Los demás descuentos van en la ficha de descuentos (PL-8c). Es una ayuda para no
 * ofrecer lo que el servidor rechazaría; él decide.
 */
export function conceptosParaSumarEnCondicion(
  catalogo: Concepto[],
  enEdicion: ConceptoEnEdicion[],
  actividad: string | null,
): Concepto[] {
  const elegidos = new Set(enEdicion.map((concepto) => concepto.conceptoId));
  const admitido = (concepto: Concepto): boolean =>
    concepto.activo &&
    concepto.formaDeCalculo !== 'sistema' &&
    (concepto.tipo === 'ingreso' || concepto.claveDeSistema === 'isr') &&
    (!soloAgricola(concepto) || actividad === 'agricola');
  return catalogo
    .filter((concepto) => admitido(concepto) && !elegidos.has(concepto.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** El concepto que se acaba de sumar a una condición: la especie nace sin fecha de consentimiento. */
export const conceptoDeCondicionNuevo = (base: ConceptoEnEdicion, concepto: Concepto): ConceptoEnEdicion =>
  esEspecie(concepto) ? { ...base, consentimientoEn: '' } : base;
