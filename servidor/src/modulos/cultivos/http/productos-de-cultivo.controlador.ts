import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarProductosDeCultivo } from '../aplicacion/casos-uso/productos/guardar-productos-de-cultivo.js';
import type { ListarProductosDeCultivo } from '../aplicacion/casos-uso/productos/listar-productos-de-cultivo.js';
import type { ProductosDeCultivoSolicitados } from './productos-de-cultivo.esquemas-http.js';
import type { ParamsDeCultivo } from './variedades.esquemas-http.js';

export interface CasosDeUsoDeProductos {
  listar: ListarProductosDeCultivo;
  guardar: GuardarProductosDeCultivo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ProductosDeCultivoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeProductos) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsDeCultivo }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.cultivoId);

  guardar = (solicitud: FastifyRequest<{ Params: ParamsDeCultivo; Body: ProductosDeCultivoSolicitados }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      cultivoId: solicitud.params.cultivoId,
      solicitud: solicitud.body,
    });
}
