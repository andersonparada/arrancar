import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Caja } from '../../../dominio/caja.js';
import { CajaInactiva } from '../../../dominio/errores-de-cajas.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';

/**
 * La caja activa donde se vende o entrega, bloqueada para compartir para que nadie la inactive a mitad. La directa no
 * se bloquea: es de sistema, no se puede inactivar ni borrar, y su política de lectura no deja bloquearla a quien no la
 * tiene asignada.
 * @throws RecursoNoEncontrado o CajaInactiva
 */
export async function cajaParaVender(cajas: RepositorioDeCajas, cajaId: string): Promise<Caja> {
  const id = Identificador.desde<'Caja'>(cajaId);
  const caja = await cajas.buscar(id);
  if (!caja) throw new RecursoNoEncontrado('La caja');
  const vigente = caja.esDirecta ? caja : await cajas.bloquear(id, 'compartir');
  if (!vigente) throw new RecursoNoEncontrado('La caja');
  if (!vigente.activa) throw new CajaInactiva();
  return vigente;
}
