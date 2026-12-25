import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ListarComprasYaContadas } from '../aplicacion/casos-uso/ya-contado/consultar-compras-ya-contadas.js';
import type { DeshacerCompraYaContada } from '../aplicacion/casos-uso/ya-contado/deshacer-compra-ya-contada.js';
import type { MarcarCompraYaContada } from '../aplicacion/casos-uso/ya-contado/marcar-compra-ya-contada.js';
import type { ObtenerOpcionesDeYaContado } from '../aplicacion/casos-uso/ya-contado/obtener-opciones-de-ya-contado.js';
import type {
  CompraYaContadaSolicitada,
  DeshacerYaContadaSolicitado,
  FiltrosDeYaContadasSolicitados,
  ParamsDeLinea,
  ParamsYaContada,
} from './compras-ya-contadas.esquemas-http.js';
import { vistaDeAsignacionesDe } from './vista-de-asignaciones.js';

export interface CasosDeUsoDeYaContado {
  listar: ListarComprasYaContadas;
  opciones: ObtenerOpcionesDeYaContado;
  marcar: MarcarCompraYaContada;
  deshacer: DeshacerCompraYaContada;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ComprasYaContadasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeYaContado) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeYaContadasSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtros: solicitud.query,
      vista: vistaDeAsignacionesDe(solicitud),
    });

  opciones = (solicitud: FastifyRequest<{ Params: ParamsDeLinea }>) =>
    this.casosDeUso.opciones.ejecutar(operadorDe(solicitud), {
      lineaId: solicitud.params.lineaId,
      vista: vistaDeAsignacionesDe(solicitud),
    });

  marcar = async (solicitud: FastifyRequest<{ Body: CompraYaContadaSolicitada }>, respuesta: FastifyReply) => {
    const marca = await this.casosDeUso.marcar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeAsignacionesDe(solicitud),
    });
    return respuesta.status(201).send(marca);
  };

  deshacer = (solicitud: FastifyRequest<{ Params: ParamsYaContada; Body: DeshacerYaContadaSolicitado }>) =>
    this.casosDeUso.deshacer.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.compraYaContadaId,
      motivo: solicitud.body.motivo,
      vista: vistaDeAsignacionesDe(solicitud),
    });
}
