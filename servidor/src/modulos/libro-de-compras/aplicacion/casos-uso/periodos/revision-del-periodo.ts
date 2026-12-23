import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_ANULACION_DE_DTE, avisoDeBandeja } from '../../../dominio/periodos/avisos-de-periodos.js';
import type { AvisoDeRevisionDto } from '../../dto/periodo.dto.js';
import type { CifrasDeVentas } from '../../puertos/cifras-de-ventas.js';
import type { ConsultasDelPeriodo } from '../../puertos/puertos-de-periodos.js';

export interface DependenciasDeLaRevision {
  consultasDelPeriodo: Pick<ConsultasDelPeriodo, 'dtePendientesQuePuedenIrEn'>;
  cifrasDeVentas: Pick<CifrasDeVentas, 'avisosDelPeriodo'>;
}

/**
 * Lo que conviene mirar antes de declarar (nunca bloquea): los DTE pendientes en la bandeja que pueden ir en el
 * período, solo si la empresa subió lotes de la bandeja que lo toquen; que los emisores pueden anular DTE hasta el
 * vencimiento, y lo que avisen los módulos de ventas. Corre dentro de la unidad de trabajo en curso.
 */
export async function revisionDelPeriodo(
  { consultasDelPeriodo, cifrasDeVentas }: DependenciasDeLaRevision,
  operador: Operador,
  periodo: string,
): Promise<AvisoDeRevisionDto[]> {
  const revision: AvisoDeRevisionDto[] = [];
  const pendientes = await consultasDelPeriodo.dtePendientesQuePuedenIrEn(periodo);
  if (pendientes) {
    revision.push({ codigo: 'bandeja_pendiente', mensaje: avisoDeBandeja(pendientes), cantidad: pendientes });
  }
  revision.push({ codigo: 'anulacion_de_dte', mensaje: AVISO_DE_ANULACION_DE_DTE });
  return [...revision, ...(await cifrasDeVentas.avisosDelPeriodo(operador, periodo))];
}
