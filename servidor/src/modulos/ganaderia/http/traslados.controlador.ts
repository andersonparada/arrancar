import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularTraslado } from '../aplicacion/casos-uso/traslados/anular-traslado.js';
import type { ListarTraslados } from '../aplicacion/casos-uso/traslados/listar-traslados.js';
import type { ObtenerTraslado } from '../aplicacion/casos-uso/traslados/obtener-traslado.js';
import type { Trasladar } from '../aplicacion/casos-uso/traslados/trasladar.js';
import type {
  AnulacionDeTrasladoSolicitada,
  FiltroDeTrasladosSolicitado,
  ParamsTraslado,
  TrasladoSolicitado,
} from './traslados.esquemas-http.js';

export interface CasosDeUsoDeTraslados {
  listar: ListarTraslados;
  obtener: ObtenerTraslado;
  trasladar: Trasladar;
  anular: AnularTraslado;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class TrasladosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeTraslados) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeTrasladosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsTraslado }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.trasladoId);

  trasladar = async (solicitud: FastifyRequest<{ Body: TrasladoSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.trasladar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(resultado);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsTraslado; Body: AnulacionDeTrasladoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      trasladoId: solicitud.params.trasladoId,
      solicitud: solicitud.body,
    });
}
