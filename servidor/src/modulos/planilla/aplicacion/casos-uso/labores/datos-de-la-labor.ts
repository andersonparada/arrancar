import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeLabor } from '../../../dominio/datos-de-labor.js';
import { LaborInvalida } from '../../../dominio/errores-de-labor.js';
import type { SolicitudDeLabor } from '../../dto/labor.dto.js';
import { conCultivos, type DependenciasDeLabores } from './dependencias-de-labores.js';

/**
 * El destino «trabajo común del campo» solo existe con Cultivos: sin él no se admite, y al editar no se borra el que
 * la labor ya tenía.
 */
export async function datosDeLaLabor(
  dependencias: Pick<DependenciasDeLabores, 'modulos'>,
  operador: Operador,
  { solicitud: pedida, actual }: { solicitud: SolicitudDeLabor; actual: DatosDeLabor | null },
): Promise<DatosDeLabor> {
  const { tipoDeLaborId, ...solicitud } = pedida;
  if (await conCultivos(dependencias, operador)) {
    return tipoDeLaborId ? { ...solicitud, destinoDelCosto: 'comun_del_campo' } : solicitud;
  }
  if (tipoDeLaborId) throw new LaborInvalida('La labor de Cultivos no es válida.');
  if (solicitud.destinoDelCosto === 'comun_del_campo') throw new LaborInvalida('El destino del costo no es válido.');
  const guardado = actual?.destinoDelCosto === 'comun_del_campo' && solicitud.destinoDelCosto === null;
  return guardado ? { ...solicitud, destinoDelCosto: 'comun_del_campo' } : solicitud;
}
