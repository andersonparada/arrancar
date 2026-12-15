import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularSuministro } from '../aplicacion/casos-uso/suministros/anular-suministro.js';
import type {
  ListarSuministros,
  ObtenerSuministro,
} from '../aplicacion/casos-uso/suministros/consultar-suministros.js';
import type { RegistrarSuministro } from '../aplicacion/casos-uso/suministros/registrar-suministro.js';
import type {
  AnulacionDeSuministroSolicitada,
  FiltroDeSuministrosSolicitado,
  ParamsLoteConSuministros,
  ParamsSuministro,
  SuministroSolicitado,
} from './suministros.esquemas-http.js';

export interface CasosDeUsoDeSuministros {
  listar: ListarSuministros;
  obtener: ObtenerSuministro;
  registrar: RegistrarSuministro;
  anular: AnularSuministro;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class SuministrosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSuministros) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeSuministrosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsSuministro }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.suministroId);

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsLoteConSuministros; Body: SuministroSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { loteId } = solicitud.params;
    const suministro = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), loteId, solicitud.body);
    return respuesta.status(201).send(suministro);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsSuministro; Body: AnulacionDeSuministroSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      suministroId: solicitud.params.suministroId,
      solicitud: solicitud.body,
    });
}
