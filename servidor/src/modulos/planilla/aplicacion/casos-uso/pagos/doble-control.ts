import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { QuienAproboNoPaga } from '../../../dominio/pagos/errores-de-pago.js';
import type { DecisionDeAprobacion } from '../../puertos/puertos-de-pagos.js';
import { planillaExistente } from '../planillas/dependencias-de-planillas.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';

/**
 * El doble control de Bancos (S1, S16): Bancos no aprueba lo que otro módulo origina y deja el control a quien lo origina.
 * Si el pago pasaría por su aprobación, quien lo hace no puede ser quien aprobó alguna de las planillas de sus recibos.
 * @throws QuienAproboNoPaga
 */
export async function exigirQuienAproboNoPaga(
  dependencias: Pick<DependenciasDePagos, 'planillas'>,
  datos: { operador: Operador; recibos: readonly ReciboPorPagar[]; decision: DecisionDeAprobacion },
): Promise<void> {
  if (!datos.decision.aplica) return;
  for (const planillaId of new Set(datos.recibos.map(({ planillaId }) => planillaId))) {
    const planilla = await planillaExistente(dependencias.planillas, planillaId);
    if (planilla.instantanea().aprobadaPor === datos.operador.usuarioId) throw new QuienAproboNoPaga();
  }
}
