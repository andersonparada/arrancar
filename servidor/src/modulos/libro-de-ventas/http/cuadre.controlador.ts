import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarCuadre } from '../aplicacion/casos-uso/cuadre/consultar-cuadre.js';
import type { ParamsDelPeriodo } from './libro.esquemas-http.js';

/** Traduce la petición del cuadre a su caso de uso; no contiene reglas de negocio. */
export class CuadreControlador {
  constructor(private readonly consultarCuadre: ConsultarCuadre) {}

  consultar = (solicitud: FastifyRequest<{ Params: ParamsDelPeriodo }>) =>
    this.consultarCuadre.ejecutar(operadorDe(solicitud), solicitud.params.periodo);
}
