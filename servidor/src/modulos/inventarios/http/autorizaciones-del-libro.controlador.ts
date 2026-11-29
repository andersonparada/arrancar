import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/actualizar-autorizacion-del-libro.js';
import type { CrearAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/crear-autorizacion-del-libro.js';
import type { EliminarAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/eliminar-autorizacion-del-libro.js';
import type { ListarAutorizacionesDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/listar-autorizaciones-del-libro.js';
import type { ObtenerAutorizacionDelLibro } from '../aplicacion/casos-uso/autorizaciones-del-libro/obtener-autorizacion-del-libro.js';
import type {
  AutorizacionDelLibroSolicitado,
  ParamsAutorizacionDelLibro,
} from './autorizaciones-del-libro.esquemas-http.js';

export interface CasosDeUsoDeAutorizacionesDelLibro {
  listar: ListarAutorizacionesDelLibro;
  obtener: ObtenerAutorizacionDelLibro;
  crear: CrearAutorizacionDelLibro;
  actualizar: ActualizarAutorizacionDelLibro;
  eliminar: EliminarAutorizacionDelLibro;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AutorizacionesDelLibroControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAutorizacionesDelLibro) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsAutorizacionDelLibro }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.autorizacionDelLibroId);

  crear = async (solicitud: FastifyRequest<{ Body: AutorizacionDelLibroSolicitado }>, respuesta: FastifyReply) => {
    const autorizacionDelLibro = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(autorizacionDelLibro);
  };

  actualizar = (
    solicitud: FastifyRequest<{ Params: ParamsAutorizacionDelLibro; Body: AutorizacionDelLibroSolicitado }>,
  ) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      autorizacionDelLibroId: solicitud.params.autorizacionDelLibroId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsAutorizacionDelLibro }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.autorizacionDelLibroId);
    return respuesta.status(204).send();
  };
}
