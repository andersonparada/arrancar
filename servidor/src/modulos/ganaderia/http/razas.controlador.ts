import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarRaza } from '../aplicacion/casos-uso/razas/actualizar-raza.js';
import type { CrearRaza } from '../aplicacion/casos-uso/razas/crear-raza.js';
import type { EliminarRaza } from '../aplicacion/casos-uso/razas/eliminar-raza.js';
import type { ListarRazas } from '../aplicacion/casos-uso/razas/listar-razas.js';
import type { ObtenerRaza } from '../aplicacion/casos-uso/razas/obtener-raza.js';
import type { RazaSolicitado, ParamsRaza } from './razas.esquemas-http.js';

export interface CasosDeUsoDeRazas {
  listar: ListarRazas;
  obtener: ObtenerRaza;
  crear: CrearRaza;
  eliminar: EliminarRaza;
  actualizar: ActualizarRaza;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class RazasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRazas) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsRaza }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.razaId);

  crear = async (solicitud: FastifyRequest<{ Body: RazaSolicitado }>, respuesta: FastifyReply) => {
    const raza = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(raza);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsRaza; Body: RazaSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      razaId: solicitud.params.razaId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsRaza }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.razaId);
    return respuesta.status(204).send();
  };
}
