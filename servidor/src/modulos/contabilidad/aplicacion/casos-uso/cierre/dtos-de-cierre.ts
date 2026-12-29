import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { aFaltante } from '../ejercicios/dtos-de-ejercicios.js';
import type { PeriodoDto, RevisionDelCierreDto } from '../../dto/cierre.dto.js';
import type { PeriodoListado } from '../../puertos/puertos-de-cierre.js';
import type { RevisionArmada } from './armador-de-revision.js';

export function aPeriodoDto(periodo: PeriodoListado): PeriodoDto {
  const { cerradoEn, ...resto } = periodo;
  return { ...resto, cerradoEn: cerradoEn?.toISOString() ?? null };
}

export function aRevisionDto(armada: RevisionArmada, faltantes: readonly ErrorEsperado[]): RevisionDelCierreDto {
  const { revision, huella, exigeMotivo, reproceso } = armada;
  return {
    ejercicio: revision.periodo.ejercicio,
    mes: revision.periodo.mes,
    faltantes: faltantes.map(aFaltante),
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
