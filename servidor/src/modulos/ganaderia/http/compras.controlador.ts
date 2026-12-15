import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCompra } from '../aplicacion/casos-uso/compras/anular-compra.js';
import type {
  ListarCompras,
  ListarLineasDelLibroParaLigar,
  ObtenerCompra,
} from '../aplicacion/casos-uso/compras/consultar-compras.js';
import type { LigarLineasDeCompra, QuitarLineaDeCompra } from '../aplicacion/casos-uso/compras/lineas-de-la-compra.js';
import type { RegistrarCompra } from '../aplicacion/casos-uso/compras/registrar-compra.js';
import type {
  AnulacionSolicitada,
  CompraSolicitada,
  FiltroDeComprasSolicitado,
  FiltroDeLineasDelLibroSolicitado,
  LineasDeCompraSolicitadas,
  ParamsCompra,
  ParamsLineaDeCompra,
} from './compras.esquemas-http.js';

export interface CasosDeUsoDeCompras {
  listar: ListarCompras;
  lineasDelLibro: ListarLineasDelLibroParaLigar;
  obtener: ObtenerCompra;
  registrar: RegistrarCompra;
  ligarLineas: LigarLineasDeCompra;
  quitarLinea: QuitarLineaDeCompra;
  anular: AnularCompra;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ComprasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCompras) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeComprasSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  lineasDelLibro = (solicitud: FastifyRequest<{ Querystring: FiltroDeLineasDelLibroSolicitado }>) =>
    this.casosDeUso.lineasDelLibro.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCompra }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.compraId);

  registrar = async (solicitud: FastifyRequest<{ Body: CompraSolicitada }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(resultado);
  };

  ligarLineas = (solicitud: FastifyRequest<{ Params: ParamsCompra; Body: LineasDeCompraSolicitadas }>) =>
    this.casosDeUso.ligarLineas.ejecutar(operadorDe(solicitud), {
      compraId: solicitud.params.compraId,
      solicitud: solicitud.body,
    });

  quitarLinea = (solicitud: FastifyRequest<{ Params: ParamsLineaDeCompra }>) =>
    this.casosDeUso.quitarLinea.ejecutar(operadorDe(solicitud), solicitud.params);

  anular = (solicitud: FastifyRequest<{ Params: ParamsCompra; Body: AnulacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      compraId: solicitud.params.compraId,
      solicitud: solicitud.body,
    });
}
