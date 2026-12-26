import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import { DatosCambiadosAlAutorizar } from '../../../dominio/embargos/errores-de-liberacion.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { trasladoRevisado } from './lo-revisado.js';
import { medirReasignable } from './medir-reasignable.js';
import type { Revision } from './revisar-liberacion.js';

/**
 * Bajo el candado, lo que quien autoriza vio sigue siendo lo de hoy y lo pedido todavía cabe en la orden que lo recibe.
 * @throws RecursoNoEncontrado, DatosCambiadosAlAutorizar, ReasignacionNoCorresponde o AutorizacionDesactualizada.
 */
export async function revisarReasignacion(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { autorizacion, huella }: Revision,
): Promise<void> {
  const revisado = await trasladoRevisado(dependencias, autorizacion);
  if (huella !== revisado.huellaDeLoRevisado) throw new DatosCambiadosAlAutorizar();
  const { resolucionId, lineaDeReciboId, ordenDestinoId, monto } = autorizacion;
  const resolucion = await dependencias.resoluciones.obtener(resolucionId!);
  if (!resolucion) throw new RecursoNoEncontrado('La resolución');
  const traslado = { lineaDeReciboId: lineaDeReciboId!, destinoId: ordenDestinoId!, resolucion };
  const maximo = await medirReasignable(dependencias, operador, traslado);
  if (aCentavos(monto ?? '0') > maximo) throw new AutorizacionDesactualizada();
}
