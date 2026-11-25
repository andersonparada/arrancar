import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDeterioro } from '../aplicacion/casos-uso/deterioros/anular-deterioro.js';
import type {
  ListarDeterioros,
  ObtenerDeterioro,
} from '../aplicacion/casos-uso/deterioros/obtener-y-listar-deterioros.js';
import type { RegistrarDeterioro } from '../aplicacion/casos-uso/deterioros/registrar-deterioro.js';
import type {
  AnulacionDeDeterioroSolicitada,
  DeterioroSolicitado,
  FiltrosDeDeteriorosSolicitados,
  ParamsDeterioro,
} from './deterioros.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeDeterioros {
  registrar: RegistrarDeterioro;
  anular: AnularDeterioro;
  listar: ListarDeterioros;
  obtener: ObtenerDeterioro;
}

/** Traduce las peticiones HTTP del deterioro a valor neto realizable a casos de uso; no contiene reglas de negocio. */
export class DeterioroControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDeterioros) {}

  registrar = async (solicitud: FastifyRequest<{ Body: DeterioroSolicitado }>, respuesta: FastifyReply) => {
    const deterioro = await this.casosDeUso.registrar.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDe(solicitud),
    );
    return respuesta.status(201).send(deterioro);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeterioro; Body: AnulacionDeDeterioroSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(
      operadorDe(solicitud),
      { deterioroId: solicitud.params.deterioroId, motivo: solicitud.body.motivo },
      vistaDe(solicitud),
    );

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeDeteriorosSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query, vistaDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeterioro }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.deterioroId, vistaDe(solicitud));
}
