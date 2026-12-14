import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/actualizar-fiesta-local.js';
import type { EliminarFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/eliminar-fiesta-local.js';
import type { CrearFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/crear-fiesta-local.js';
import type { ListarFiestasLocales } from '../aplicacion/casos-uso/fiestas-locales/listar-fiestas-locales.js';
import type { ObtenerFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/obtener-fiesta-local.js';
import type { FiestaLocalSolicitado, ParamsFiestaLocal } from './fiestas-locales.esquemas-http.js';

export interface CasosDeUsoDeFiestasLocales {
  listar: ListarFiestasLocales;
  obtener: ObtenerFiestaLocal;
  crear: CrearFiestaLocal;
  actualizar: ActualizarFiestaLocal;
  eliminar: EliminarFiestaLocal;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class FiestasLocalesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeFiestasLocales) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsFiestaLocal }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.fiestaLocalId);

  crear = async (solicitud: FastifyRequest<{ Body: FiestaLocalSolicitado }>, respuesta: FastifyReply) => {
    const fiestaLocal = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(fiestaLocal);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsFiestaLocal; Body: FiestaLocalSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      fiestaLocalId: solicitud.params.fiestaLocalId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsFiestaLocal }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.fiestaLocalId);
    return respuesta.status(204).send();
  };
}
