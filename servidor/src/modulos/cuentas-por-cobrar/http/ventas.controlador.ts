import type { SustituirFactura } from '../aplicacion/casos-uso/ventas/sustituir-factura.js';
import type { CorregirFactura } from '../aplicacion/casos-uso/ventas/corregir-factura.js';
import type { CorreccionDeFacturaSolicitada } from './ventas-con-certificador.esquemas-http.js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ObtenerDatosParaAnularVenta } from '../aplicacion/casos-uso/ventas/obtener-datos-para-anular-venta.js';
import type { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import type { ObtenerTiposDeFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/obtener-tipos-de-factura-de-la-venta.js';
import type { ObtenerExistenciasDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-existencias-del-mostrador.js';
import type { ListarVentas } from '../aplicacion/casos-uso/ventas/listar-ventas.js';
import type { ObtenerVenta } from '../aplicacion/casos-uso/ventas/obtener-venta.js';
import type { EntregarVenta } from '../aplicacion/casos-uso/ventas/entregar-venta.js';
import type { ObtenerRecibosDeVenta } from '../aplicacion/casos-uso/ventas/obtener-recibos-de-venta.js';
import type { ListarPedidosPendientes } from '../aplicacion/casos-uso/ventas/listar-pedidos-pendientes.js';
import type { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import type { RegistrarVentaConFactura } from '../aplicacion/casos-uso/ventas/registrar-venta-con-factura.js';
import type { RegistrarVentaConCertificador } from '../aplicacion/casos-uso/ventas/registrar-venta-con-certificador.js';
import type { RegistrarVentaConCertificadorSolicitada } from './ventas-con-certificador.esquemas-http.js';
import type { RegistrarVentaConFacturaSolicitada } from './ventas-con-factura.esquemas-http.js';
import type { SubirSoporteDeMerma } from '../aplicacion/casos-uso/ventas/subir-soporte-de-merma.js';
import type {
  AnularVentaSolicitada,
  EntregarVentaSolicitada,
  ListarVentasSolicitado,
  ParamsMostrador,
  ParamsVenta,
  RegistrarVentaSolicitada,
} from './ventas.esquemas-http.js';

export interface CasosDeUsoDeVentas {
  registrar: RegistrarVenta;
  registrarConFactura: RegistrarVentaConFactura;
  registrarConCertificador: RegistrarVentaConCertificador;
  corregirFactura: CorregirFactura;
  sustituirFactura: SustituirFactura;
  tiposDeFactura: ObtenerTiposDeFacturaDeLaVenta;
  pedidos: ListarPedidosPendientes;
  entregar: EntregarVenta;
  recibos: ObtenerRecibosDeVenta;
  anular: AnularVenta;
  paraAnular: ObtenerDatosParaAnularVenta;
  obtener: ObtenerVenta;
  listar: ListarVentas;
  existencias: ObtenerExistenciasDelMostrador;
  subirSoporte: SubirSoporteDeMerma;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class VentasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeVentas) {}

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarVentaSolicitada }>, respuesta: FastifyReply) => {
    const venta = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(venta);
  };

  tiposDeFactura = (solicitud: FastifyRequest<{ Querystring: { fecha: string } }>) =>
    this.casosDeUso.tiposDeFactura.ejecutar(operadorDe(solicitud), solicitud.query.fecha);

  registrarConFactura = async (
    solicitud: FastifyRequest<{ Body: RegistrarVentaConFacturaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const venta = await this.casosDeUso.registrarConFactura.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(venta);
  };

  registrarConCertificador = async (
    solicitud: FastifyRequest<{ Body: RegistrarVentaConCertificadorSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const venta = await this.casosDeUso.registrarConCertificador.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(venta);
  };

  sustituirFactura = (solicitud: FastifyRequest<{ Params: { ventaId: string } }>) =>
    this.casosDeUso.sustituirFactura.ejecutar(operadorDe(solicitud), solicitud.params);

  corregirFactura = (solicitud: FastifyRequest<{ Params: { ventaId: string }; Body: CorreccionDeFacturaSolicitada }>) =>
    this.casosDeUso.corregirFactura.ejecutar(operadorDe(solicitud), { ...solicitud.params, ...solicitud.body });

  pedidos = (solicitud: FastifyRequest) => this.casosDeUso.pedidos.ejecutar(operadorDe(solicitud), undefined);

  listar = (solicitud: FastifyRequest<{ Querystring: ListarVentasSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtro, paginacion: { pagina, limite } });
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);

  existencias = (solicitud: FastifyRequest<{ Params: ParamsMostrador }>) =>
    this.casosDeUso.existencias.ejecutar(operadorDe(solicitud), solicitud.params.cajaId);

  subirSoporte = async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    const subido = await this.casosDeUso.subirSoporte.ejecutar(operadorDe(solicitud), archivo);
    return respuesta.status(201).send(subido);
  };

  entregar = (solicitud: FastifyRequest<{ Params: ParamsVenta; Body: EntregarVentaSolicitada }>) =>
    this.casosDeUso.entregar.ejecutar(operadorDe(solicitud), {
      ventaId: solicitud.params.ventaId,
      ...solicitud.body,
    });

  recibos = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.recibos.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);

  anular = (solicitud: FastifyRequest<{ Params: ParamsVenta; Body: AnularVentaSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      ventaId: solicitud.params.ventaId,
      motivo: solicitud.body.motivo,
      causa: solicitud.body.causa,
      fechaDeAnulacionSat: solicitud.body.fechaDeAnulacionSat,
      autorizacionId: solicitud.body.autorizacionId,
      mercaderia: solicitud.body.mercaderia,
      devolucion: solicitud.body.devolucion,
      autorizacionDeDevolucionId: solicitud.body.autorizacionDeDevolucionId,
    });

  paraAnular = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.paraAnular.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);
}
