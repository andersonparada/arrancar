import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularSalida } from '../aplicacion/casos-uso/salidas-de-valores/anular-salida.js';
import type { DarSalida } from '../aplicacion/casos-uso/salidas-de-valores/dar-salida.js';
import type {
  ListarConceptosDeSalida,
  ListarSalidas,
  ObtenerSalida,
} from '../aplicacion/casos-uso/salidas-de-valores/leer-salidas.js';
import type {
  AnularSalidaSolicitado,
  DarSalidaSolicitado,
  ListarSalidasSolicitado,
  ParamsDeSalida,
} from './salidas-de-valores.esquemas-http.js';

export interface CasosDeUsoDeSalidas {
  dar: DarSalida;
  anular: AnularSalida;
  listar: ListarSalidas;
  obtener: ObtenerSalida;
  conceptos: ListarConceptosDeSalida;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class SalidasDeValoresControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSalidas) {}

  dar = async (solicitud: FastifyRequest<{ Body: DarSalidaSolicitado }>, respuesta: FastifyReply) => {
    const salida = await this.casosDeUso.dar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(salida);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeSalida; Body: AnularSalidaSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });

  conceptos = (solicitud: FastifyRequest) => this.casosDeUso.conceptos.ejecutar(operadorDe(solicitud));

  listar = (solicitud: FastifyRequest<{ Querystring: ListarSalidasSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeSalida }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);
}
