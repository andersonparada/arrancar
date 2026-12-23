import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { RECURSO_DE_DESCUENTOS } from './dependencias-de-descuentos.js';

/** Los avisos que dicen que quien actúa también registró, pagó, entregó o condonó. */
const CONFLICTOS = ['condona_quien_registro', 'anula_quien_registro', 'anula_quien_condono'];

/**
 * Con `avisar`, condonar, anular por error y anular una condonación dejan, además, la entrada `autorizar` con el conflicto,
 * como al pagar (§37.29, 11). Sin conflicto no hace nada.
 */
export async function dejarRastroDelConflicto(
  auditoria: Auditoria,
  datos: { operador: Operador; descuentoId: string; motivo: string; advertencias: readonly AvisoDePago[] },
): Promise<void> {
  const { operador, descuentoId, motivo, advertencias } = datos;
  const conflicto = advertencias.find(({ codigo }) => CONFLICTOS.includes(codigo));
  if (!conflicto) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_DESCUENTOS,
    registroId: descuentoId,
    accion: 'autorizar',
    anterior: { conflicto: conflicto.codigo, usuarioId: operador.usuarioId },
    motivo,
  });
}
