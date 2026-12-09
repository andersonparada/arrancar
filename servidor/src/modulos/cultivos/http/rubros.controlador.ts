import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarRubro } from '../aplicacion/casos-uso/rubros/actualizar-rubro.js';
import type { CrearRubro } from '../aplicacion/casos-uso/rubros/crear-rubro.js';
import type { ListarRubros } from '../aplicacion/casos-uso/rubros/listar-rubros.js';
import type { ObtenerRubro } from '../aplicacion/casos-uso/rubros/obtener-rubro.js';
import type { EliminarRubro } from '../aplicacion/casos-uso/rubros/eliminar-rubro.js';
import type { RubroSolicitado, ParamsRubro } from './rubros.esquemas-http.js';

export interface CasosDeUsoDeRubros {
  listar: ListarRubros;
  obtener: ObtenerRubro;
  crear: CrearRubro;
  actualizar: ActualizarRubro;
  eliminar: EliminarRubro;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class RubrosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRubros) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsRubro }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.rubroId);

  crear = async (solicitud: FastifyRequest<{ Body: RubroSolicitado }>, respuesta: FastifyReply) => {
    const rubro = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(rubro);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsRubro; Body: RubroSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      rubroId: solicitud.params.rubroId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsRubro }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.rubroId);
    return respuesta.status(204).send();
  };
}
