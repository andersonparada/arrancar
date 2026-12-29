import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { UsarOtroIngrediente } from '../aplicacion/casos-uso/por-descargar/cambiar-ingrediente.js';
import type { DescargarPendientes } from '../aplicacion/casos-uso/por-descargar/descargar-pendientes.js';
import type { ListarPorDescargar } from '../aplicacion/casos-uso/por-descargar/listar-por-descargar.js';
import type {
  ConsultaPorDescargar,
  DescargarPendientesSolicitado,
  OtroIngredienteSolicitado,
  ParamsLinea,
} from './por-descargar.esquemas-http.js';

export interface CasosDeUsoPorDescargar {
  listar: ListarPorDescargar;
  descargar: DescargarPendientes;
  otroIngrediente: UsarOtroIngrediente;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PorDescargarControlador {
  constructor(private readonly casosDeUso: CasosDeUsoPorDescargar) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaPorDescargar }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query.estado);

  descargar = (solicitud: FastifyRequest<{ Body: DescargarPendientesSolicitado }>) =>
    this.casosDeUso.descargar.ejecutar(operadorDe(solicitud), solicitud.body.lineas);

  otroIngrediente = async (solicitud: FastifyRequest<{ Params: ParamsLinea; Body: OtroIngredienteSolicitado }>) => {
    const cambio = { ...solicitud.body, lineaId: solicitud.params.lineaId };
    await this.casosDeUso.otroIngrediente.ejecutar(operadorDe(solicitud), cambio);
    return { cambiada: true };
  };
}
