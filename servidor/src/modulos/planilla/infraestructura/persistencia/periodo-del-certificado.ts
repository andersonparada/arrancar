import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DatosParaElCertificado } from '../../aplicacion/dto/certificado.dto.js';
import { diasDelPeriodo, type Periodo } from '../../dominio/periodos-de-planilla.js';

/** Un recibo leído para el certificado: su período y sus bases (texto con decimales, o `null`). */
export interface ReciboDelPeriodo {
  desde: string;
  hasta: string;
  ordinaria: string | null;
  conExtraordinario: string | null;
}

/** Lo ordinario del goce que corresponde a sus días dentro del período. */
function parteDelGoce(goce: ReciboDelPeriodo, periodo: Periodo): number {
  const comun = {
    desde: goce.desde > periodo.desde ? goce.desde : periodo.desde,
    hasta: goce.hasta < periodo.hasta ? goce.hasta : periodo.hasta,
  };
  if (comun.desde > comun.hasta) return 0;
  return Math.round((aCentavos(goce.ordinaria ?? '0') * diasDelPeriodo(comun)) / diasDelPeriodo(goce));
}

/**
 * El período del recibo ordinario con lo de sus complementarias sumado: lo ordinario es la suma de las bases ordinarias
 * y lo extraordinario, la suma de lo que cada recibo trae de más (nunca negativo). De cada goce de vacaciones que toca el
 * período se suma lo de sus días dentro de él: esa parte del salario la pagó su propia planilla.
 */
export function sumarPeriodoConComplementarias(
  ordinario: ReciboDelPeriodo,
  complementarias: readonly ReciboDelPeriodo[],
  vacaciones: readonly ReciboDelPeriodo[] = [],
): NonNullable<DatosParaElCertificado['ultimoPeriodo']> {
  let ordinarioTotal = 0;
  let extraordinarioTotal = 0;
  for (const recibo of [ordinario, ...complementarias]) {
    const base = aCentavos(recibo.ordinaria ?? '0');
    ordinarioTotal += base;
    extraordinarioTotal += Math.max(aCentavos(recibo.conExtraordinario ?? '0') - base, 0);
  }
  for (const goce of vacaciones) ordinarioTotal += parteDelGoce(goce, ordinario);
  return {
    desde: ordinario.desde,
    hasta: ordinario.hasta,
    ordinario: ordinarioTotal,
    extraordinario: extraordinarioTotal,
  };
}
