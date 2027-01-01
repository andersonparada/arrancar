import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularRecepcion } from '../aplicacion/casos-uso/recepciones/anular-recepcion.js';
import type {
  ListarRecepcionesDeOrden,
  ObtenerLoPorRecibir,
} from '../aplicacion/casos-uso/recepciones/consultar-recepciones.js';
import type { RegistrarRecepcion } from '../aplicacion/casos-uso/recepciones/registrar-recepcion.js';
import type { MotivoSolicitado, ParamsOrden } from './ordenes.esquemas-http.js';
import type { ParamsRecepcion, RecepcionSolicitada } from './recepciones.esquemas-http.js';

export interface CasosDeUsoDeRecepciones {
  porRecibir: ObtenerLoPorRecibir;
  listar: ListarRecepcionesDeOrden;
  registrar: RegistrarRecepcion;
  anular: AnularRecepcion;
}

type ConOrden = FastifyRequest<{ Params: ParamsOrden }>;

/** Traduce las peticiones HTTP de lo recibido a casos de uso; ninguna respuesta lleva precios. */
export class RecepcionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRecepciones) {}

  porRecibir = (solicitud: ConOrden) =>
    this.casosDeUso.porRecibir.ejecutar(operadorDe(solicitud), solicitud.params.ordenId);

  listar = (solicitud: ConOrden) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.ordenId);

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsOrden; Body: RecepcionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { ordenId: solicitud.params.ordenId, solicitud: solicitud.body };
    return respuesta.status(201).send(await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), pedido));
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsRecepcion; Body: MotivoSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      recepcionId: solicitud.params.recepcionId,
      motivo: solicitud.body.motivo,
    });
}
