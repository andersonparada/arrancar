import type { InformacionDeConcepto } from './conceptos-de-puesto.js';
import type { ConceptoDeCondicion } from './datos-de-condicion.js';
import { ConceptoDeSistema, EspecieNoAdmitida, IsrSinNit } from './errores-de-trabajador.js';

/** Lo que el dominio necesita saber de la persona para admitir los conceptos de su condición. */
export interface ContextoDeConceptos {
  /** ¿El tercero tiene NIT (no consumidor final)? El ISR retenido lo exige (C10). */
  tieneNit: boolean;
  /** La actividad de la condición: la especie de alimentos solo se admite en la agrícola (C1, Constitución art. 102 d). */
  actividad: string;
}

const ES_PRESTACION_DE_LEY = (concepto: InformacionDeConcepto) =>
  concepto.naturaleza === 'aguinaldo' || concepto.naturaleza === 'bono_14';

const ES_ISR = (concepto: InformacionDeConcepto) => concepto.claveDeSistema === 'isr';

/**
 * Por qué un concepto no se asigna en una condición, o `null` si se admite. `yaEstaba`: ya era de la condición; así la
 * condición que ya pagaba Aguinaldo o Bono 14 se puede volver a guardar (el finiquito y la ordinaria avisan de ese pago, §26.6).
 */
export function motivoDeNoAsignar(concepto: InformacionDeConcepto, yaEstaba: boolean): string | null {
  if (concepto.tipo === 'aporte_patronal' || concepto.tipo === 'provision') {
    return 'lo calcula el motor de la planilla: no se asigna';
  }
  if (concepto.formaDeCalculo === 'sistema') return 'lo calcula el motor de la planilla: no se asigna';
  if (!yaEstaba && ES_PRESTACION_DE_LEY(concepto)) {
    return 'se paga con novedades de monto por período de prestación: no se asigna a una condición';
  }
  if (!concepto.activo && !yaEstaba) return 'está inactivo';
  return null;
}

function exigirEspecieAdmitida(
  concepto: InformacionDeConcepto,
  asignado: ConceptoDeCondicion,
  contexto: ContextoDeConceptos,
): void {
  if (contexto.actividad !== 'agricola') {
    throw new EspecieNoAdmitida(`«${concepto.nombre}» solo se admite en una condición de actividad agrícola.`);
  }
  if (asignado.consentimientoEn === null) {
    throw new EspecieNoAdmitida(`«${concepto.nombre}» exige la fecha del consentimiento de la persona.`);
  }
}

function exigirReglasDelConcepto(
  concepto: InformacionDeConcepto,
  asignado: ConceptoDeCondicion,
  contexto: ContextoDeConceptos,
): void {
  if (concepto.naturaleza === 'especie_alimentos_campo') exigirEspecieAdmitida(concepto, asignado, contexto);
  if (ES_ISR(concepto) && asignado.valor !== null && Number(asignado.valor) > 0 && !contexto.tieneNit) {
    throw new IsrSinNit();
  }
}

/**
 * Cada concepto debe existir y poder asignarse (ni aportes, provisiones ni conceptos del motor; uno inactivo solo si la
 * condición ya lo tenía), la especie de alimentos lleva su consentimiento y el ISR exige NIT.
 * @throws ConceptoDeSistema con el nombre del primero que no se admite.
 */
export function exigirConceptosAsignables(
  conceptos: readonly ConceptoDeCondicion[],
  catalogo: ReadonlyMap<string, InformacionDeConcepto>,
  contexto: ContextoDeConceptos & { previos: ReadonlySet<string> },
): void {
  for (const asignado of conceptos) {
    const concepto = catalogo.get(asignado.conceptoId);
    const motivo = concepto ? motivoDeNoAsignar(concepto, contexto.previos.has(asignado.conceptoId)) : 'no existe';
    if (concepto === undefined || motivo !== null) {
      throw new ConceptoDeSistema(`«${concepto?.nombre ?? 'El concepto'}» no se asigna en una condición: ${motivo}.`);
    }
    exigirReglasDelConcepto(concepto, asignado, contexto);
  }
}
