import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarVariedad } from '../aplicacion/casos-uso/variedades/actualizar-variedad.js';
import type { CrearVariedad } from '../aplicacion/casos-uso/variedades/crear-variedad.js';
import type { EliminarVariedad } from '../aplicacion/casos-uso/variedades/eliminar-variedad.js';
import type { ListarVariedades } from '../aplicacion/casos-uso/variedades/listar-variedades.js';
import type { ParamsDeCultivo, ParamsVariedad, VariedadSolicitada } from './variedades.esquemas-http.js';

export interface CasosDeUsoDeVariedades {
  listar: ListarVariedades;
  crear: CrearVariedad;
  actualizar: ActualizarVariedad;
  eliminar: EliminarVariedad;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class VariedadesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeVariedades) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsDeCultivo }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.cultivoId);

  crear = async (
    solicitud: FastifyRequest<{ Params: ParamsDeCultivo; Body: VariedadSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const variedad = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), {
      cultivoId: solicitud.params.cultivoId,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(variedad);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsVariedad; Body: VariedadSolicitada }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      cultivoId: solicitud.params.cultivoId,
      variedadId: solicitud.params.variedadId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsVariedad }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), {
      cultivoId: solicitud.params.cultivoId,
      variedadId: solicitud.params.variedadId,
    });
    return respuesta.status(204).send();
  };
}
