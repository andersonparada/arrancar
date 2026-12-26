import type { PeriodoDto, RevisionDelCierreDto } from '../../dto/cierre.dto.js';
import type { PeriodoListado } from '../../puertos/puertos-de-cierre.js';
import type { RevisionArmada } from './armador-de-revision.js';

export function aPeriodoDto(periodo: PeriodoListado): PeriodoDto {
  const { cerradoEn, ...resto } = periodo;
  return { ...resto, cerradoEn: cerradoEn?.toISOString() ?? null };
}

export function aRevisionDto(armada: RevisionArmada): RevisionDelCierreDto {
  const { revision, huella, exigeMotivo, reproceso } = armada;
  return {
    ejercicio: revision.periodo.ejercicio,
    mes: revision.periodo.mes,
    hallazgos: revision.hallazgos.map(({ soloAlRevisar = '', mensaje, ...hallazgo }) => ({
      ...hallazgo,
      mensaje: `${mensaje}${soloAlRevisar}`,
    })),
    cifras: revision.cifras,
    exigeMotivo,
    huella,
    reproceso,
  };
}
