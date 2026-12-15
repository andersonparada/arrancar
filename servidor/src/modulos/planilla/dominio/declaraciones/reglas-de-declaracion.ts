import { esFechaIso } from '../fecha-iso.js';
import type { CuotasDelMes, DeclaracionDeIgss, ResumenDelMes } from './datos-de-declaracion.js';
import {
  DeclaracionDesactualizada,
  DeclaracionEnOtroEstado,
  DeclaracionSinRecibos,
  MesDeDeclaracionFuturo,
  MesDeDeclaracionInvalido,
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

/**
 * Lo preparado debe seguir igual al presentar: si se aprobó o anuló una planilla del mes en el medio, las cifras que se
 * llevarían al IGSS ya no son las de las planillas. @throws DeclaracionDesactualizada
 */
export function exigirCifrasVigentes(declaracion: DeclaracionDeIgss, resumen: ResumenDelMes): void {
  const igual =
    declaracion.trabajadores === resumen.trabajadores &&
    declaracion.baseCentavos === resumen.baseCentavos &&
    declaracion.laboralCentavos === resumen.laboralCentavos &&
    declaracion.patronalCentavos === resumen.patronalCentavos &&
    declaracion.irtraCentavos === resumen.irtraCentavos &&
    declaracion.intecapCentavos === resumen.intecapCentavos;
  if (!igual) throw new DeclaracionDesactualizada();
}
