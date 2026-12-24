import { causaDelCierreManual } from '../descuentos/condonacion.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';

/** Cómo se termina una orden que el juzgado levantó: de una vez, o pidiéndolo para que otra persona lo autorice. */
export type FormaDeTerminar = 'directa' | 'por_autorizar';

/** Nulo si la orden ya no está vigente o su terminación ya está pedida. */
export async function formaDeTerminar(
  { consultas, reglas, autorizaciones }: DependenciasDeEmbargos,
  descuentoId: string,
): Promise<FormaDeTerminar | null> {
  const orden = await consultas.obtener(descuentoId);
  if (orden.estado !== 'vigente' || (await autorizaciones.hayPendiente(descuentoId, 'terminar'))) return null;
  const cierre = { estado: 'terminado', causa_del_cierre: causaDelCierreManual(orden) };
  const tipos = await reglas.tiposPorAutorizar(descuentoId, cierre);
  return tipos.includes('terminar') ? 'por_autorizar' : 'directa';
}
