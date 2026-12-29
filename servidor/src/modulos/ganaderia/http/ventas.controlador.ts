import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import type { ListarVentas, ObtenerVenta } from '../aplicacion/casos-uso/ventas/consultar-ventas.js';
import type {
  DesligarDocumentoDeVenta,
  LigarDocumentoDeVenta,
} from '../aplicacion/casos-uso/ventas/ligar-documento-de-venta.js';
import type { ListarDocumentosParaLigar } from '../aplicacion/casos-uso/ventas/listar-documentos-para-ligar.js';
import type { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import type { AnulacionSolicitada } from './compras.esquemas-http.js';
import type {
  DocumentosParaLigarSolicitados,
  FiltroDeVentasSolicitado,
  LigaDeVentaSolicitada,
  ParamsVenta,
  VentaSolicitada,
} from './ventas.esquemas-http.js';

export interface CasosDeUsoDeVentas {
  listar: ListarVentas;
  obtener: ObtenerVenta;
  registrar: RegistrarVenta;
  ligar: LigarDocumentoDeVenta;
  desligar: DesligarDocumentoDeVenta;
  anular: AnularVenta;
  paraLigar: ListarDocumentosParaLigar;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class VentasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeVentas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeVentasSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);

  registrar = async (solicitud: FastifyRequest<{ Body: VentaSolicitada }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(resultado);
  };

  ligar = (solicitud: FastifyRequest<{ Params: ParamsVenta; Body: LigaDeVentaSolicitada }>) =>
    this.casosDeUso.ligar.ejecutar(operadorDe(solicitud), {
      ventaId: solicitud.params.ventaId,
      solicitud: solicitud.body,
    });

  paraLigar = (solicitud: FastifyRequest<{ Params: ParamsVenta; Querystring: DocumentosParaLigarSolicitados }>) =>
    this.casosDeUso.paraLigar.ejecutar(operadorDe(solicitud), {
      ventaId: solicitud.params.ventaId,
      modulo: solicitud.query.modulo,
    });

  desligar = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.desligar.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);

  anular = (solicitud: FastifyRequest<{ Params: ParamsVenta; Body: AnulacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      ventaId: solicitud.params.ventaId,
      solicitud: solicitud.body,
    });
}
