import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AclararPago } from '../aplicacion/casos-uso/pagos/aclarar-pago.js';
import type { ConsultarPagos } from '../aplicacion/casos-uso/pagos/consultar-pagos.js';
import type { ConsultarOpcionesDePago } from '../aplicacion/casos-uso/pagos/consultar-opciones-de-pago.js';
import type { ExportarComprasPagadas } from '../aplicacion/casos-uso/pagos/exportar-compras-pagadas.js';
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
  OpcionesDePagoSolicitadas,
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
  exportar: ExportarComprasPagadas;
  opciones: ConsultarOpcionesDePago;
}

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export class PagosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePagos) {}

  consultar = (solicitud: FastifyRequest<{ Params: ParamsDeDocumento }>) =>
    this.casosDeUso.consultar.ejecutar(operadorDe(solicitud), {
      documentoId: solicitud.params.documentoId,
      verMovimientos: contextoDe(solicitud).permisos.has('bancos.movimientos.ver'),
    });

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeComprasPagadas }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  exportar = async (solicitud: FastifyRequest<{ Querystring: FiltroDeComprasPagadas }>, respuesta: FastifyReply) => {
    const { nombre, contenido } = await this.casosDeUso.exportar.ejecutar(operadorDe(solicitud), solicitud.query);
    return respuesta
      .header('Content-Type', TIPO_EXCEL)
      .header('Content-Disposition', `attachment; filename="${nombre}"`)
      .send(contenido);
  };

  opciones = (solicitud: FastifyRequest<{ Querystring: OpcionesDePagoSolicitadas }>) =>
    this.casosDeUso.opciones.ejecutar(operadorDe(solicitud), {
      ...solicitud.query,
      verMovimientos: contextoDe(solicitud).permisos.has('bancos.movimientos.ver'),
      puedeSacar: contextoDe(solicitud).permisos.has('cuentas-por-cobrar.salidas-de-valores.crear'),
    });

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
