import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AutorizacionDelTopeDto, CobroConDetalleDto } from '../../dto/cobro.dto.js';
import type { ConfiguracionDeCobros, RastroDeCreacionDeCobros } from '../../puertos/puertos-de-cobros.js';

export interface PiezasDelTope {
  rastro: RastroDeCreacionDeCobros;
  configuracion: Pick<ConfiguracionDeCobros, 'topeDelDirectoCentavos'>;
}

/**
 * Quién autorizó un cobro directo sobre el tope; nulo si no hacía falta. En los cobros anteriores a que se anotara y
 * que pasan del tope de hoy, `autorizadoPor` es nulo: no consta.
 */
export async function autorizacionDelTope(
  { rastro, configuracion }: PiezasDelTope,
  operador: Operador,
  { id, forma, monto }: Pick<CobroConDetalleDto, 'id' | 'forma' | 'monto'>,
): Promise<AutorizacionDelTopeDto | null> {
  if (forma !== 'directo') return null;
  const creacion = await rastro.creacionDe(id);
  if (!creacion) return null;
  if (creacion.anotada) return creacion.autorizacion;
  const tope = await configuracion.topeDelDirectoCentavos(operador);
  return aCentavos(monto) > tope ? { autorizadoPor: null, autoaprobada: false } : null;
}
