import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarCultivo } from '../aplicacion/casos-uso/cultivos/actualizar-cultivo.js';
import type { CrearCultivo } from '../aplicacion/casos-uso/cultivos/crear-cultivo.js';
import type { ListarCultivos } from '../aplicacion/casos-uso/cultivos/listar-cultivos.js';
import type { ObtenerCultivo } from '../aplicacion/casos-uso/cultivos/obtener-cultivo.js';
import type { EliminarCultivo } from '../aplicacion/casos-uso/cultivos/eliminar-cultivo.js';
import type { CultivoSolicitado, ParamsCultivo } from './cultivos.esquemas-http.js';

export interface CasosDeUsoDeCultivos {
  listar: ListarCultivos;
  obtener: ObtenerCultivo;
  crear: CrearCultivo;
  actualizar: ActualizarCultivo;
  eliminar: EliminarCultivo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CultivosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCultivos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCultivo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.cultivoId);

  crear = async (solicitud: FastifyRequest<{ Body: CultivoSolicitado }>, respuesta: FastifyReply) => {
    const cultivo = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(cultivo);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsCultivo; Body: CultivoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      cultivoId: solicitud.params.cultivoId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsCultivo }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.cultivoId);
    return respuesta.status(204).send();
  };
}
