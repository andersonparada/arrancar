import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AclararPago } from '../aplicacion/casos-uso/pagos/aclarar-pago.js';
import type { ConsultarPagos } from '../aplicacion/casos-uso/pagos/consultar-pagos.js';
import type { CorregirPago } from '../aplicacion/casos-uso/pagos/corregir-pago.js';
import type { ListarComprasPagadas } from '../aplicacion/casos-uso/pagos/listar-compras-pagadas.js';
import type { PagarDocumento } from '../aplicacion/casos-uso/pagos/pagar-documento.js';
import type { QuitarPago } from '../aplicacion/casos-uso/pagos/quitar-pago.js';
import type { SentidoDelPago } from '../dominio/pago-de-documento.js';
import type { ParamsDeDocumento } from './documentos.bajas.esquemas-http.js';
import type {
  AclararSolicitado,
  CorregirSolicitado,
  DatosDelPagoSolicitados,
  FiltroDeComprasPagadas,
  ParamsDePago,
  QuitarSolicitado,
} from './pagos.esquemas-http.js';

export interface CasosDeUsoDePagos {
  consultar: ConsultarPagos;
  pagar: PagarDocumento;
  aclarar: AclararPago;
  corregir: CorregirPago;
  quitar: QuitarPago;
  listar: ListarComprasPagadas;
}

export class PagosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePagos) {}

  consultar = (solicitud: FastifyRequest<{ Params: ParamsDeDocumento }>) =>
    this.casosDeUso.consultar.ejecutar(operadorDe(solicitud), solicitud.params.documentoId);

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeComprasPagadas }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  anotar =
    (sentido: SentidoDelPago) =>
    (solicitud: FastifyRequest<{ Params: ParamsDeDocumento; Body: DatosDelPagoSolicitados }>) =>
      this.casosDeUso.pagar.ejecutar(operadorDe(solicitud), {
        documentoId: solicitud.params.documentoId,
        datos: solicitud.body,
        sentido,
      });

  aclarar = (solicitud: FastifyRequest<{ Params: ParamsDePago; Body: AclararSolicitado }>) => {
    const { forma, motivo, ...datos } = solicitud.body;
    const { pagoId } = solicitud.params;
    return this.casosDeUso.aclarar.ejecutar(operadorDe(solicitud), { pagoId, forma, motivo, datos });
  };

  corregir = (solicitud: FastifyRequest<{ Params: ParamsDePago; Body: CorregirSolicitado }>) =>
    this.casosDeUso.corregir.ejecutar(operadorDe(solicitud), { ...solicitud.params, ...solicitud.body });

  quitar = (solicitud: FastifyRequest<{ Params: ParamsDePago; Body: QuitarSolicitado }>) =>
    this.casosDeUso.quitar.ejecutar(operadorDe(solicitud), { ...solicitud.params, ...solicitud.body });
}
