import type { InformacionDeConcepto } from './conceptos-de-puesto.js';
import type { ConceptoDeCondicion } from './datos-de-condicion.js';
import { ConceptoDeSistema, EmbargoEnLaCondicion, EspecieNoAdmitida, IsrSinNit } from './errores-de-trabajador.js';
import { esNaturalezaDeEmbargo } from './naturalezas.js';

/** Lo que el dominio necesita saber de la persona para admitir los conceptos de su condición. */
export interface ContextoDeConceptos {
  /** ¿El tercero tiene NIT (no consumidor final)? El ISR retenido lo exige (C10). */
  tieneNit: boolean;
  /** La actividad de la condición: la especie de alimentos solo se admite en la agrícola (C1, Constitución art. 102 d). */
  actividad: string;
}

const SOLO_NACE_DEL_DIA = 'las horas ordinarias salen de lo que se anota cada día';

const ES_PRESTACION_DE_LEY = (concepto: InformacionDeConcepto) =>
  concepto.naturaleza === 'aguinaldo' || concepto.naturaleza === 'bono_14';

const ES_DE_VACACIONES = (concepto: InformacionDeConcepto) =>
  concepto.naturaleza === 'vacaciones_gozadas' || concepto.naturaleza === 'vacaciones_compensadas';

/** Los embargos van en Descuentos, uno por orden judicial: por naturaleza, nunca por código, y también si ya estaba asignado. */
const MOTIVO_DE_EMBARGO = 'los embargos se registran en Descuentos, con su orden judicial';

const LO_CALCULA_EL_MOTOR = ({ tipo, formaDeCalculo }: InformacionDeConcepto) =>
  tipo === 'aporte_patronal' || tipo === 'provision' || formaDeCalculo === 'sistema';

const ES_ISR = (concepto: InformacionDeConcepto) => concepto.claveDeSistema === 'isr';

/**
 * Por qué un concepto no se asigna en una condición, o `null` si se admite. `yaEstaba`: ya era de la condición; así la
 * condición que ya pagaba Aguinaldo o Bono 14 se puede volver a guardar (el finiquito y la ordinaria avisan de ese pago, §26.6).
 */
export function motivoDeNoAsignar(concepto: InformacionDeConcepto, yaEstaba: boolean): string | null {
  if (esNaturalezaDeEmbargo(concepto.naturaleza)) return MOTIVO_DE_EMBARGO;
  if (LO_CALCULA_EL_MOTOR(concepto)) {
    return 'lo calcula el motor de la planilla: no se asigna';
  }
  if (ES_DE_VACACIONES(concepto)) return 'las vacaciones se registran como goce, con sus días';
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

/** Las horas ordinarias solo nacen del día de la cuadrilla: una cantidad fija las pagaría sin haberlas trabajado. */
function exigirSinCantidadDeHorasOrdinarias(concepto: InformacionDeConcepto, cantidad: string | null): void {
  if (concepto.claveDeSistema === 'hora_ordinaria' && cantidad !== null) {
    throw new ConceptoDeSistema(`«${concepto.nombre}» no se asigna con cantidad fija: ${SOLO_NACE_DEL_DIA}.`);
  }
}

function exigirReglasDelConcepto(
  concepto: InformacionDeConcepto,
  asignado: ConceptoDeCondicion,
  contexto: ContextoDeConceptos,
): void {
  exigirSinCantidadDeHorasOrdinarias(concepto, asignado.cantidad);
  if (concepto.naturaleza === 'especie_alimentos_campo') exigirEspecieAdmitida(concepto, asignado, contexto);
  if (ES_ISR(concepto) && asignado.valor !== null && Number(asignado.valor) > 0 && !contexto.tieneNit) {
    throw new IsrSinNit();
  }
}

function exigirAsignable(
  asignado: ConceptoDeCondicion,
  concepto: InformacionDeConcepto | undefined,
  contexto: ContextoDeConceptos & { previos: ReadonlySet<string> },
): void {
  if (concepto === undefined) throw new ConceptoDeSistema('«El concepto» no se asigna en una condición: no existe.');
  if (esNaturalezaDeEmbargo(concepto.naturaleza)) throw new EmbargoEnLaCondicion();
  const motivo = motivoDeNoAsignar(concepto, contexto.previos.has(asignado.conceptoId));
  if (motivo !== null) throw new ConceptoDeSistema(`«${concepto.nombre}» no se asigna en una condición: ${motivo}.`);
  exigirReglasDelConcepto(concepto, asignado, contexto);
}

/**
 * Cada concepto debe existir y poder asignarse (ni aportes, provisiones ni conceptos del motor; uno inactivo solo si la
 * condición ya lo tenía), la especie de alimentos lleva su consentimiento y el ISR exige NIT.
 * @throws EmbargoEnLaCondicion si alguno es de naturaleza de embargo (siempre, aunque ya estuviera asignado).
 * @throws ConceptoDeSistema con el nombre del primero que no se admite.
 */
export function exigirConceptosAsignables(
  conceptos: readonly ConceptoDeCondicion[],
  catalogo: ReadonlyMap<string, InformacionDeConcepto>,
  contexto: ContextoDeConceptos & { previos: ReadonlySet<string> },
): void {
  for (const asignado of conceptos) exigirAsignable(asignado, catalogo.get(asignado.conceptoId), contexto);
}
