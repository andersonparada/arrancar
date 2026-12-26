import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { medirReasignable } from './medir-reasignable.js';

/**
 * Bajo el candado, lo pedido todavía cabe en la orden que lo recibe.
 * @throws RecursoNoEncontrado, ReasignacionNoCorresponde o AutorizacionDesactualizada.
 */
export async function revisarReasignacion(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { resolucionId, lineaDeReciboId, ordenDestinoId, monto }: AutorizacionDeEmbargo,
): Promise<void> {
  const resolucion = await dependencias.resoluciones.obtener(resolucionId!);
  if (!resolucion) throw new RecursoNoEncontrado('La resolución');
  const traslado = { lineaDeReciboId: lineaDeReciboId!, destinoId: ordenDestinoId!, resolucion };
  const maximo = await medirReasignable(dependencias, operador, traslado);
  if (aCentavos(monto ?? '0') > maximo) throw new AutorizacionDesactualizada();
}
