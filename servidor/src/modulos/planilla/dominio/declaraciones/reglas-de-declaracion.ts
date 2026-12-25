import { esFechaIso } from '../fecha-iso.js';
import type { CuotasDelMes, DeclaracionDeIgss, ResumenDelMes } from './datos-de-declaracion.js';
import {
  DeclaracionDesactualizada,
  DeclaracionEnOtroEstado,
  DeclaracionSinRecibos,
  MesDeDeclaracionFuturo,
  MesDeDeclaracionInvalido,
  MesNoCerrado,
  NumeroDePlanillaIgssInvalido,
} from './errores-de-declaracion.js';

/** El mes debe ser el primer día de un mes real. @throws MesDeDeclaracionInvalido */
export function exigirMesDeDeclaracion(mes: string): string {
  if (!esFechaIso(mes) || !mes.endsWith('-01')) throw new MesDeDeclaracionInvalido();
  return mes;
}

/** Declarar o pagar un mes que no ha empezado no tiene sentido. @throws MesDeDeclaracionFuturo */
export function exigirMesYaEmpezado(mes: string, hoy: string): void {
  if (mes > hoy) throw new MesDeDeclaracionFuturo();
}

/** El primer día del mes siguiente (`2026-12-01` da `2027-01-01`). */
export function primerDiaDelMesSiguiente(mes: string): string {
  const [anio = 0, numero = 1] = mes.split('-').map(Number);
  return new Date(Date.UTC(anio, numero, 1)).toISOString().slice(0, 10);
}

/** Un mes está cerrado desde el primer día del mes siguiente. */
export function mesCerrado(mes: string, hoy: string): boolean {
  return hoy >= primerDiaDelMesSiguiente(mes);
}

/**
 * El IGSS recibe la planilla del mes calendario vencido (Acuerdo 1421, art. 9): ni hoy ni la fecha de presentación o de
 * pago pueden ser anteriores al primer día del mes siguiente. Es regla de ley, no se configura. @throws MesNoCerrado
 */
export function exigirMesCerrado(mes: string, fechas: { hoy: string; fecha?: string }): void {
  const cierre = primerDiaDelMesSiguiente(mes);
  if (fechas.hoy < cierre) throw new MesNoCerrado();
  if (fechas.fecha !== undefined && fechas.fecha < cierre) {
    throw new MesNoCerrado('La fecha no puede ser anterior al primer día del mes siguiente al declarado.');
  }
}

/** Lo que se paga al IGSS en una boleta: la cuota laboral, la patronal, el IRTRA y el INTECAP. */
export function totalDeCuotas(cuotas: Omit<CuotasDelMes, 'baseCentavos'>): number {
  return cuotas.laboralCentavos + cuotas.patronalCentavos + cuotas.irtraCentavos + cuotas.intecapCentavos;
}

/** Sin recibos que coticen no hay nada que declarar. @throws DeclaracionSinRecibos */
export function exigirAlgoQueDeclarar(resumen: Pick<ResumenDelMes, 'trabajadores'>): void {
  if (resumen.trabajadores === 0) throw new DeclaracionSinRecibos();
}

/** El número de la planilla del IGSS, sin espacios sobrantes. @throws NumeroDePlanillaIgssInvalido */
export function exigirNumeroDePlanillaIgss(texto: string | null | undefined): string {
  const limpio = texto?.trim() ?? '';
  if (limpio.length < 3 || limpio.length > 30) throw new NumeroDePlanillaIgssInvalido();
  return limpio;
}

/** Solo una declaración preparada se presenta. @throws DeclaracionEnOtroEstado */
export function exigirPresentable(declaracion: Pick<DeclaracionDeIgss, 'estado'>): void {
  if (declaracion.estado !== 'preparada') {
    throw new DeclaracionEnOtroEstado('Solo una declaración preparada se marca como presentada.');
  }
}

/** Solo una declaración presentada se paga. @throws DeclaracionEnOtroEstado */
export function exigirPagable(declaracion: Pick<DeclaracionDeIgss, 'estado'>): void {
  if (declaracion.estado !== 'presentada') {
    throw new DeclaracionEnOtroEstado('Solo una declaración presentada se paga.');
  }
}

/** Una declaración anulada no cambia más. @throws DeclaracionEnOtroEstado */
export function exigirAnulable(declaracion: Pick<DeclaracionDeIgss, 'estado'>): void {
  if (declaracion.estado === 'anulada') throw new DeclaracionEnOtroEstado('La declaración ya está anulada.');
}

/** Lo que de una declaración tiene que seguir igual: las cifras de las planillas y el estimado de la cuota mínima. */
const cifrasComparables = (
  cifras: CuotasDelMes & { trabajadores: number },
  estimado: { ajusteCentavos: number | null; ajusteMaximoCentavos: number | null },
) =>
  [
    cifras.trabajadores,
    cifras.baseCentavos,
    cifras.laboralCentavos,
    cifras.patronalCentavos,
    cifras.irtraCentavos,
    cifras.intecapCentavos,
    estimado.ajusteCentavos,
    estimado.ajusteMaximoCentavos,
  ].join('|');

/**
 * Lo preparado debe seguir igual al presentar: si se aprobó o anuló una planilla del mes en el medio, o se corrigió una
 * fecha de ingreso que mueve el estimado, las cifras ya no son las de hoy. @throws DeclaracionDesactualizada
 */
export function exigirCifrasVigentes(
  declaracion: DeclaracionDeIgss,
  resumen: ResumenDelMes,
  estimado: { ajusteCentavos: number | null; ajusteMaximoCentavos: number | null },
): void {
  const preparada = cifrasComparables(declaracion, {
    ajusteCentavos: declaracion.ajusteEstimadoCentavos,
    ajusteMaximoCentavos: declaracion.ajusteMaximoCentavos,
  });
  if (preparada !== cifrasComparables(resumen, estimado)) throw new DeclaracionDesactualizada();
}
