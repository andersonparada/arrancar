import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ListarHechos } from '../aplicacion/casos-uso/hechos/consultar-hechos.js';
import type { ResolverHecho } from '../aplicacion/casos-uso/hechos/resolver-hecho.js';
import type { ReprocesarHechos } from '../aplicacion/casos-uso/hechos/reprocesar-hechos.js';
import type { FiltroDeHechosSolicitado, ParametrosDeHecho, ResolucionSolicitada } from './hechos.esquemas-http.js';

export interface CasosDeUsoDeHechos {
  listar: ListarHechos;
  reprocesar: ReprocesarHechos;
  resolver: ResolverHecho;
}

/** Traduce las peticiones HTTP de la bandeja de hechos a casos de uso; no contiene reglas de negocio. */
export class HechosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeHechos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeHechosSolicitado }>) => {
    const { limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { ...filtro, tamano: limite });
  };

  reprocesar = (solicitud: FastifyRequest) => this.casosDeUso.reprocesar.ejecutar(operadorDe(solicitud));

  resolver = async (
    solicitud: FastifyRequest<{ Params: ParametrosDeHecho; Body: ResolucionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const { eventoId } = solicitud.params;
    await this.casosDeUso.resolver.ejecutar(operadorDe(solicitud), { eventoId, motivo: solicitud.body.motivo });
    return respuesta.status(204).send();
  };
}
