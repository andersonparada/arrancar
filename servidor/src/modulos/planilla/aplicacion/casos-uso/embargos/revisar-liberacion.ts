import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import { DatosCambiadosAlAutorizar } from '../../../dominio/embargos/errores-de-liberacion.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { liberacionMedida } from './lo-revisado.js';

export type Revision = { autorizacion: AutorizacionDeEmbargo; huella: string | undefined };

/**
 * Bajo el candado, lo que quien autoriza vio sigue siendo lo de hoy y la resolución todavía suelta lo pedido. De lo
 * demás (quién puede, la casilla, la resolución) responde la base.
 * @throws DatosCambiadosAlAutorizar o AutorizacionDesactualizada.
 */
export async function revisarLiberacion(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { autorizacion, huella }: Revision,
): Promise<void> {
  const { revisado, medida } = await liberacionMedida(dependencias, operador, autorizacion);
  if (huella !== revisado.huellaDeLoRevisado) throw new DatosCambiadosAlAutorizar();
  if (aCentavos(autorizacion.monto ?? '0') > medida.maximo) throw new AutorizacionDesactualizada();
}
