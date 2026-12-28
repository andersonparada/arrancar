import { aniosAnteriores, repartirGoces } from '../calculo/finiquito/anios-de-servicio.js';
import { sumarMeses, ultimoAniversario } from '../calculo/finiquito/fechas.js';
import { faltaHistorial } from '../calculo/finiquito/promedios.js';
import { saldoQueCubre } from '../calculo/finiquito/saldo-inicial.js';
import type { EntradaDeFiniquito, GoceDeVacaciones } from '../calculo/finiquito/tipos.js';
import type { Fraccion } from '../calculo/fraccion.js';

const MESES_DEL_ANIO = 12;

/**
 * Los días hábiles de vacaciones de años cumplidos que la persona no ha gozado en la fecha (`entrada.fechaDeFin`), con la
 * misma cuenta del finiquito; `null` si sin recibos ni saldo inicial no se puede saber.
 */
export function saldoDeVacaciones(entrada: EntradaDeFiniquito): Fraccion | null {
  const inicio = ultimoAniversario(entrada.antiguedadDesde, entrada.fechaDeFin);
  const anteriores = aniosAnteriores(entrada, inicio);
  if (faltaHistorial(entrada) && saldoQueCubre(entrada) === null && anteriores.totalDeAnios > 0) return null;
  return repartirGoces(entrada, { anteriores, inicioDelAnioEnCurso: inicio }).pendientes;
}

/** Qué parte del goce del año de servicio es la que empieza en `primerDia`: 1 si es la primera. */
export function parteDelGoce(
  goces: readonly GoceDeVacaciones[],
  { antiguedadDesde, primerDia }: { antiguedadDesde: string; primerDia: string },
): number {
  const inicio = ultimoAniversario(antiguedadDesde, primerDia);
  const fin = sumarMeses(inicio, MESES_DEL_ANIO);
  return goces.filter(({ desde }) => desde !== undefined && desde >= inicio && desde < fin).length + 1;
}
