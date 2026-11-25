import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { accionesDeSolicitud, type PuedeHacer } from '../../acciones-de-solicitud.js';
import type { SolicitudConAccionesDto } from '../../dto/solicitud-detallada.dto.js';
import type { ConsultasDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';

/** Quien mira o resuelve una solicitud y qué permisos tiene su sesión. */
export interface Quien {
  operador: Operador;
  puede: PuedeHacer;
}

/** Lo que cada caso de uso de las solicitudes recibe: cuál solicitud y quién la mira. */
export interface PedidoSobreUnaSolicitud extends Quien {
  solicitudId: string;
}

/** La solicitud con su historia y lo que `quien` puede hacer con ella. */
export async function fichaDeSolicitud(
  consultas: Pick<ConsultasDeSolicitudes, 'detallada'>,
  solicitudId: string,
  { operador, puede }: Quien,
): Promise<SolicitudConAccionesDto> {
  const solicitud = await consultas.detallada(solicitudId);
  return { ...solicitud, ...accionesDeSolicitud(solicitud, operador, puede) };
}
