import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarProducto } from '../aplicacion/casos-uso/productos/actualizar-producto.js';
import type { EliminarProducto } from '../aplicacion/casos-uso/productos/eliminar-producto.js';
import type { CrearProducto } from '../aplicacion/casos-uso/productos/crear-producto.js';
import type { ListarProductos } from '../aplicacion/casos-uso/productos/listar-productos.js';
import type { ObtenerProducto } from '../aplicacion/casos-uso/productos/obtener-producto.js';
import type { VenderSinControlDeExistencia } from '../aplicacion/casos-uso/productos/vender-sin-control.js';
import type { RecetasAlMomento } from '../aplicacion/puertos/puertos-de-produccion.js';
import type { VincularArticulo } from '../aplicacion/casos-uso/productos/vincular-articulo.js';
import type {
  ParamsProducto,
  ProductoSolicitado,
  VenderSinControlSolicitado,
  VincularArticuloSolicitado,
} from './productos.esquemas-http.js';

export interface CasosDeUsoDeProductos {
  listar: ListarProductos;
  obtener: ObtenerProducto;
  crear: CrearProducto;
  actualizar: ActualizarProducto;
  eliminar: EliminarProducto;
  venderSinControl: VenderSinControlDeExistencia;
  vincular: VincularArticulo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ProductosControlador {
  constructor(
    private readonly casosDeUso: CasosDeUsoDeProductos,
    private readonly recetas: RecetasAlMomento,
  ) {}

  articulosAlMomento = (solicitud: FastifyRequest) => this.recetas.articulos(operadorDe(solicitud));

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsProducto }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.productoId);

  crear = async (solicitud: FastifyRequest<{ Body: ProductoSolicitado }>, respuesta: FastifyReply) => {
    const producto = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(producto);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsProducto; Body: ProductoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      productoId: solicitud.params.productoId,
      solicitud: solicitud.body,
    });

  venderSinControl = (solicitud: FastifyRequest<{ Body: VenderSinControlSolicitado }>) =>
    this.casosDeUso.venderSinControl.ejecutar(operadorDe(solicitud), solicitud.body.productoIds);

  vincular = (solicitud: FastifyRequest<{ Params: ParamsProducto; Body: VincularArticuloSolicitado }>) =>
    this.casosDeUso.vincular.ejecutar(operadorDe(solicitud), {
      productoId: solicitud.params.productoId,
      articuloId: solicitud.body.articuloId,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsProducto }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.productoId);
    return respuesta.status(204).send();
  };
}
