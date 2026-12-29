import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  ListarDevolucionesDeVenta,
  ObtenerDevolucionDeVenta,
} from '../aplicacion/casos-uso/devoluciones-de-venta/leer-devoluciones-de-venta.js';
import type { ObtenerDatosParaDevolver } from '../aplicacion/casos-uso/devoluciones-de-venta/obtener-datos-para-devolver.js';
import type { RegistrarDevolucionDeVenta } from '../aplicacion/casos-uso/devoluciones-de-venta/registrar-devolucion-de-venta.js';
import type { DevolverConCertificador } from '../aplicacion/casos-uso/devoluciones-de-venta/devolver-con-certificador.js';
import type { AnularDevolucionDeVenta } from '../aplicacion/casos-uso/devoluciones-de-venta/anular-devolucion-de-venta.js';
import type {
  AnulacionDeDevolucionSolicitada,
  DevolucionDeVentaSolicitada,
} from './devoluciones-de-venta.esquemas-http.js';
import type { ParamsVenta } from './ventas.esquemas-http.js';

export interface CasosDeUsoDeDevolucionesDeVenta {
  datos: ObtenerDatosParaDevolver;
  registrar: RegistrarDevolucionDeVenta;
  conCertificador: DevolverConCertificador;
  listar: ListarDevolucionesDeVenta;
  obtener: ObtenerDevolucionDeVenta;
  anular: AnularDevolucionDeVenta;
}

export class DevolucionesDeVentaControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDevolucionesDeVenta) {}

  datos = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.datos.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsVenta; Body: DevolucionDeVentaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { ...solicitud.body, ventaId: solicitud.params.ventaId };
    const devolucion = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.status(201).send(devolucion);
  };

  conCertificador = (solicitud: FastifyRequest<{ Params: ParamsVenta; Body: DevolucionDeVentaSolicitada }>) =>
    this.casosDeUso.conCertificador.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      ventaId: solicitud.params.ventaId,
    });

  listar = (solicitud: FastifyRequest<{ Params: ParamsVenta }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.ventaId);

  anular = (solicitud: FastifyRequest<{ Params: { id: string }; Body: AnulacionDeDevolucionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), { ...solicitud.body, devolucionId: solicitud.params.id });

  obtener = (solicitud: FastifyRequest<{ Params: { id: string } }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);
}
