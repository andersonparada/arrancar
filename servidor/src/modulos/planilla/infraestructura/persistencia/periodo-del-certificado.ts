import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DatosParaElCertificado } from '../../aplicacion/dto/certificado.dto.js';

/** Un recibo leído para el certificado: su período y sus bases (texto con decimales, o `null`). */
export interface ReciboDelPeriodo {
  desde: string;
  hasta: string;
  ordinaria: string | null;
  conExtraordinario: string | null;
}

/**
 * El período del recibo ordinario con lo de sus complementarias sumado: lo ordinario es la suma de las bases ordinarias
 * y lo extraordinario, la suma de lo que cada recibo trae de más (nunca negativo).
 */
export function sumarPeriodoConComplementarias(
  ordinario: ReciboDelPeriodo,
  complementarias: readonly ReciboDelPeriodo[],
): NonNullable<DatosParaElCertificado['ultimoPeriodo']> {
  let ordinarioTotal = 0;
  let extraordinarioTotal = 0;
  for (const recibo of [ordinario, ...complementarias]) {
    const base = aCentavos(recibo.ordinaria ?? '0');
    ordinarioTotal += base;
    extraordinarioTotal += Math.max(aCentavos(recibo.conExtraordinario ?? '0') - base, 0);
  }
  return {
    desde: ordinario.desde,
    hasta: ordinario.hasta,
    ordinario: ordinarioTotal,
    extraordinario: extraordinarioTotal,
  };
}
