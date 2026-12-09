import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/actualizar-producto-sanitario.js';
import type { CrearProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/crear-producto-sanitario.js';
import type { EliminarProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/eliminar-producto-sanitario.js';
import type { ListarProductosSanitarios } from '../aplicacion/casos-uso/productos-sanitarios/listar-productos-sanitarios.js';
import type { ObtenerProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/obtener-producto-sanitario.js';
import type { ProductoSanitarioSolicitado, ParamsProductoSanitario } from './productos-sanitarios.esquemas-http.js';

export interface CasosDeUsoDeProductosSanitarios {
  listar: ListarProductosSanitarios;
  obtener: ObtenerProductoSanitario;
  crear: CrearProductoSanitario;
  eliminar: EliminarProductoSanitario;
  actualizar: ActualizarProductoSanitario;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ProductosSanitariosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeProductosSanitarios) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsProductoSanitario }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.productoSanitarioId);

  crear = async (solicitud: FastifyRequest<{ Body: ProductoSanitarioSolicitado }>, respuesta: FastifyReply) => {
    const productoSanitario = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(productoSanitario);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsProductoSanitario; Body: ProductoSanitarioSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      productoSanitarioId: solicitud.params.productoSanitarioId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsProductoSanitario }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.productoSanitarioId);
    return respuesta.status(204).send();
  };
}
