import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { QuienAproboNoPaga } from '../../../dominio/pagos/errores-de-pago.js';
import type { DecisionDeAprobacion } from '../../puertos/puertos-de-pagos.js';
import { planillaExistente } from '../planillas/dependencias-de-planillas.js';
import { RECURSO_DE_PAGOS, type DependenciasDePagos } from './dependencias-de-pagos.js';

/** El aviso de quien aprueba y paga sin que Bancos pida aprobación: no bloquea, pero deja rastro. */
export const AVISO_DE_APROBO_Y_PAGA: AvisoDePago = {
  codigo: 'aprobo_y_paga',
  detalle: 'Usted aprobó esta planilla y también la paga',
};

/**
 * El doble control de Bancos (S1, S16): Bancos no aprueba lo que otro módulo origina y deja el control a quien lo origina.
 * Si el pago pasaría por su aprobación, quien lo hace no puede ser quien aprobó alguna de las planillas de sus recibos.
 * Si Bancos no la pide, no se bloquea: se devuelve el aviso `aprobo_y_paga` cuando quien paga aprobó alguna de ellas.
 * @throws QuienAproboNoPaga
 */
export async function exigirQuienAproboNoPaga(
  dependencias: Pick<DependenciasDePagos, 'planillas'>,
  datos: { operador: Operador; recibos: readonly Pick<ReciboPorPagar, 'planillaId'>[]; decision: DecisionDeAprobacion },
): Promise<AvisoDePago | null> {
  let aprobo = false;
  for (const planillaId of new Set(datos.recibos.map(({ planillaId }) => planillaId))) {
    const planilla = await planillaExistente(dependencias.planillas, planillaId);
    if (planilla.instantanea().aprobadaPor !== datos.operador.usuarioId) continue;
    if (datos.decision.aplica) throw new QuienAproboNoPaga();
    aprobo = true;
  }
  return aprobo ? AVISO_DE_APROBO_Y_PAGA : null;
}

/** Los avisos de un pago con el de «aprobó y paga», si lo hay. */
export function conAvisoDeAproboYPaga(avisos: AvisoDePago[], aviso: AvisoDePago | null): AvisoDePago[] {
  return aviso === null ? avisos : [...avisos, aviso];
}

/** Deja en la auditoría que quien aprobó la planilla también pagó (`autorizar`, excepción a la separación de funciones). */
export async function dejarRastroDeAproboYPaga(
  dependencias: Pick<DependenciasDePagos, 'auditoria'>,
  datos: { pagoId: string; aviso: AvisoDePago | null },
): Promise<void> {
  if (datos.aviso === null) return;
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_PAGOS,
    registroId: datos.pagoId,
    accion: 'autorizar',
    anterior: { aviso: datos.aviso.codigo },
    motivo: datos.aviso.detalle,
  });
}
