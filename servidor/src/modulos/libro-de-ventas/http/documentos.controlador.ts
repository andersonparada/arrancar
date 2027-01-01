import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarVentasPorLigar } from '../aplicacion/casos-uso/ligas/consultar-ventas-por-ligar.js';
import type { AnularDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/anular-documento-de-venta.js';
import type {
  ListarDocumentosDeVenta,
  ObtenerDocumentoDeVenta,
} from '../aplicacion/casos-uso/documentos/consultar-documentos-de-venta.js';
import type { ConsultarTiposDeFactura } from '../aplicacion/casos-uso/documentos/consultar-tipos-de-factura.js';
import type { EliminarDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/eliminar-documento-de-venta.js';
import type { ReflejarAnulacionDeLaSat } from '../aplicacion/casos-uso/documentos/reflejar-anulacion-de-la-sat.js';
import type { RegistrarDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/registrar-documento-de-venta.js';
import type {
  AnulacionDeDocumentoSolicitada,
  DocumentoSolicitado,
  VentasPorLigarSolicitadas,
  FiltroDeDocumentosSolicitado,
  ParamsDeDocumento,
  ReflejoDeAnulacionSolicitado,
} from './documentos.esquemas-http.js';

export interface CasosDeUsoDeDocumentos {
  registrar: RegistrarDocumentoDeVenta;
  listar: ListarDocumentosDeVenta;
  obtener: ObtenerDocumentoDeVenta;
  anular: AnularDocumentoDeVenta;
  eliminar: EliminarDocumentoDeVenta;
  reflejarAnulacion: ReflejarAnulacionDeLaSat;
  tiposDeFactura: ConsultarTiposDeFactura;
  ventasPorLigar: ConsultarVentasPorLigar;
}

const PERMISO_DE_LIQUIDAR_SIN_DINERO = 'libro-de-ventas.documentos.liquidar-sin-dinero';

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DocumentosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDocumentos) {}

  registrar = async (solicitud: FastifyRequest<{ Body: DocumentoSolicitado }>, respuesta: FastifyReply) => {
    const puedeLiquidarSinDinero = contextoDe(solicitud).permisos.has(PERMISO_DE_LIQUIDAR_SIN_DINERO);
    const registrado = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body, {
      puedeLiquidarSinDinero,
    });
    return respuesta.status(201).send(registrado);
  };

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeDocumentosSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), filtro, { pagina, limite });
  };

  tiposDeFactura = (solicitud: FastifyRequest<{ Querystring: { fecha: string } }>) =>
    this.casosDeUso.tiposDeFactura.ejecutar(operadorDe(solicitud), solicitud.query.fecha);

  ventasPorLigar = (solicitud: FastifyRequest<{ Querystring: VentasPorLigarSolicitadas }>) =>
    this.casosDeUso.ventasPorLigar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeDocumento }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.documentoId);

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeDocumento; Body: AnulacionDeDocumentoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      documentoId: solicitud.params.documentoId,
      ...solicitud.body,
    });

  reflejarAnulacion = (solicitud: FastifyRequest<{ Params: ParamsDeDocumento; Body: ReflejoDeAnulacionSolicitado }>) =>
    this.casosDeUso.reflejarAnulacion.ejecutar(operadorDe(solicitud), {
      documentoId: solicitud.params.documentoId,
      motivo: solicitud.body.motivo,
    });

  /** Responde 200 con `{ avisos }` (no 204) para poder avisar que el período puede estar declarado. */
  eliminar = (solicitud: FastifyRequest<{ Params: ParamsDeDocumento }>) =>
    this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.documentoId);
}
