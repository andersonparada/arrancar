import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { QuienMarcoNoDeshace } from '../../../dominio/errores-de-entrega.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import {
  entregasBloqueadas,
  type LecturaDeEntregas,
  type RetiroParaEvaluar,
} from '../retiros/separacion-de-entregas.js';

/** Quién deshace, si tiene conflicto con lo que deshace y el retiro (nulo en el efectivo sin banco). */
export interface Deshacedor {
  operador: Operador;
  conflicto: boolean;
  retiro: RetiroParaEvaluar | null;
}

/**
 * Deshacer una entrega propia sigue `planilla.anticipos.separacion_de_funciones`; con un retiro, además, la aprobación de
 * Bancos obliga a otra persona. Devuelve si hay conflicto permitido, que se avisa y queda en la auditoría.
 * @throws QuienMarcoNoDeshace
 */
export async function revisarQuienDeshace(
  dependencias: LecturaDeEntregas,
  { operador, conflicto, retiro }: Deshacedor,
): Promise<boolean> {
  if (!conflicto) return false;
  const bloquea = retiro
    ? await entregasBloqueadas(dependencias, operador, retiro)
    : (await dependencias.politicasDeAnticipos.separacionDeFunciones(operador)) === 'bloquear';
  if (bloquea) throw new QuienMarcoNoDeshace();
  return true;
}

/** La entrada `autorizar` de quien deshace su propia entrega, y el aviso de la respuesta. */
export async function dejarRastroDeDeshacer(
  auditoria: Auditoria,
  datos: { operador: Operador; recurso: string; registroId: string; motivo: string },
): Promise<AvisoDePago> {
  const { operador, recurso, registroId, motivo } = datos;
  await auditoria.registrar({
    recurso,
    registroId,
    accion: 'autorizar',
    anterior: { conflicto: 'deshace_su_entrega', usuarioId: operador.usuarioId },
    motivo,
  });
  return { codigo: 'deshace_su_entrega', detalle: 'Usted entregó o registró este dinero y también deshizo la entrega' };
}
