import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularReparto } from '../aplicacion/casos-uso/repartos/anular-reparto.js';
import type { ListarRepartos, ObtenerReparto } from '../aplicacion/casos-uso/repartos/consultar-repartos.js';
import type { ProponerReparto } from '../aplicacion/casos-uso/repartos/proponer-reparto.js';
import type { RegistrarReparto } from '../aplicacion/casos-uso/repartos/registrar-reparto.js';
import type {
  AnulacionDeRepartoSolicitada,
  FiltrosDeRepartosSolicitados,
  ParamsReparto,
  PropuestaDeRepartoSolicitada,
  RepartoSolicitado,
} from './repartos.esquemas-http.js';
import { vistaDeRepartosDe } from './vista-de-repartos.js';

export interface CasosDeUsoDeRepartos {
  listar: ListarRepartos;
  obtener: ObtenerReparto;
  proponer: ProponerReparto;
  registrar: RegistrarReparto;
  anular: AnularReparto;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class RepartosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRepartos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeRepartosSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtros: solicitud.query,
      vista: vistaDeRepartosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsReparto }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      repartoId: solicitud.params.repartoId,
      vista: vistaDeRepartosDe(solicitud),
    });

  proponer = (solicitud: FastifyRequest<{ Querystring: PropuestaDeRepartoSolicitada }>) =>
    this.casosDeUso.proponer.ejecutar(operadorDe(solicitud), {
      ...solicitud.query,
      deCierre: solicitud.query.deCierre ?? false,
      vista: vistaDeRepartosDe(solicitud),
    });

  registrar = async (solicitud: FastifyRequest<{ Body: RepartoSolicitado }>, respuesta: FastifyReply) => {
    const reparto = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeRepartosDe(solicitud),
    });
    return respuesta.status(201).send(reparto);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsReparto; Body: AnulacionDeRepartoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      repartoId: solicitud.params.repartoId,
      motivo: solicitud.body.motivo,
      vista: vistaDeRepartosDe(solicitud),
    });
}
