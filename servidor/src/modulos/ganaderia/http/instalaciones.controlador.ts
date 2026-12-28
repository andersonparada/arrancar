import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarInstalacion } from '../aplicacion/casos-uso/instalaciones/actualizar-instalacion.js';
import type { CrearInstalacion } from '../aplicacion/casos-uso/instalaciones/crear-instalacion.js';
import type { EliminarInstalacion } from '../aplicacion/casos-uso/instalaciones/eliminar-instalacion.js';
import type { ListarInstalaciones } from '../aplicacion/casos-uso/instalaciones/listar-instalaciones.js';
import type { ObtenerInstalacion } from '../aplicacion/casos-uso/instalaciones/obtener-instalacion.js';
import type { InstalacionSolicitada, ParamsInstalacion } from './instalaciones.esquemas-http.js';

export interface CasosDeUsoDeInstalaciones {
  listar: ListarInstalaciones;
  obtener: ObtenerInstalacion;
  crear: CrearInstalacion;
  actualizar: ActualizarInstalacion;
  eliminar: EliminarInstalacion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class InstalacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeInstalaciones) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsInstalacion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.instalacionId);

  crear = async (solicitud: FastifyRequest<{ Body: InstalacionSolicitada }>, respuesta: FastifyReply) => {
    const instalacion = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(instalacion);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsInstalacion; Body: InstalacionSolicitada }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      instalacionId: solicitud.params.instalacionId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsInstalacion }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.instalacionId);
    return respuesta.status(204).send();
  };
}
