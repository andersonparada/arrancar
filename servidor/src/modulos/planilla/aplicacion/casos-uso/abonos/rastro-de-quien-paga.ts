import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';

/**
 * Quien registra y paga un reintegro queda en la auditoría como `autorizar` y recibe el aviso: la misma regla en el pago en
 * el acto y en el posterior con la separación en `avisar` (§37.23, punto 9), y siempre en el efectivo (§43.19).
 */
export async function dejarRastroDeQuienPaga(
  auditoria: Auditoria,
  { operador, abono }: { operador: Operador; abono: AbonoRegistrado },
): Promise<AvisoDePago> {
  await auditoria.registrar({
    recurso: RECURSO_DE_DESCUENTOS,
    registroId: abono.descuentoId,
    accion: 'autorizar',
    anterior: { conflicto: 'registra_y_paga', usuarioId: operador.usuarioId, reintegroId: abono.id },
    motivo: abono.motivo,
  });
  return { codigo: 'registra_y_paga', detalle: 'Usted registró este reintegro y también lo pagó' };
}
