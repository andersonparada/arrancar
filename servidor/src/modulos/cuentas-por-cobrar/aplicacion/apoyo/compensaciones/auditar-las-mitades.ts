import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PagoDeCompensacionHecho } from '../../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import type { CobroDeCompensacion } from '../../../dominio/cobros/cobro.js';
import { RECURSO_DE_COBROS } from '../cobros/dependencias-de-cobros.js';
import type { DependenciasDeCompensaciones } from './dependencias-de-compensaciones.js';

/** El recurso de auditoría de los pagos de Cuentas por pagar (no se importa: los módulos no se cruzan). */
const RECURSO_DE_PAGOS = 'cuentas-por-pagar.pagos';

export interface MitadesHechas {
  cobro: CobroDeCompensacion;
  pagado: PagoDeCompensacionHecho;
  numero: string;
}

/** Deja dicho en el rastro del cobro y en el del pago que nacieron de una compensación. */
export async function anotarEnLaAuditoria(
  { auditoria }: Pick<DependenciasDeCompensaciones, 'auditoria'>,
  { cobro, pagado, numero }: MitadesHechas,
): Promise<void> {
  const motivo = `Compensación ${numero}`;
  const { montoCentavos, ...datos } = cobro;
  const anterior = { ...datos, monto: deCentavos(montoCentavos) };
  await auditoria.registrar({ recurso: RECURSO_DE_COBROS, registroId: cobro.id, accion: 'crear', anterior, motivo });
  await auditoria.registrar({
    recurso: RECURSO_DE_PAGOS,
    registroId: pagado.pagoId,
    accion: 'crear',
    anterior: { id: pagado.pagoId, forma: 'compensacion', monto: anterior.monto, fecha: cobro.fecha },
    motivo,
  });
}
