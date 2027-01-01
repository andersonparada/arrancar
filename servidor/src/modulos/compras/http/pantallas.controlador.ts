import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { EnviarOrdenPorCorreo } from '../aplicacion/casos-uso/envio/enviar-orden-por-correo.js';
import type { GenerarPdfDeOrden } from '../aplicacion/casos-uso/envio/generar-pdf-de-orden.js';
import type { PrepararEnvioDeOrden } from '../aplicacion/casos-uso/envio/preparar-envio.js';
import type {
  ListarPedidosAnteriores,
  ObtenerOpcionesDeOrden,
} from '../aplicacion/casos-uso/formulario/consultar-formulario.js';
import { VER_PRECIOS } from '../permisos.js';
import type { ParamsOrden } from './ordenes.esquemas-http.js';
import type { CorreoSolicitado, ProveedorSolicitado } from './pantallas.esquemas-http.js';

export interface CasosDeUsoDePantallas {
  opciones: ObtenerOpcionesDeOrden;
  anteriores: ListarPedidosAnteriores;
  pdf: GenerarPdfDeOrden;
  envio: PrepararEnvioDeOrden;
  correo: EnviarOrdenPorCorreo;
}

type ConOrden = FastifyRequest<{ Params: ParamsOrden }>;

const vePrecios = (solicitud: FastifyRequest) => contextoDe(solicitud).permisos.has(VER_PRECIOS);

const pedido = (solicitud: ConOrden) => ({ ordenId: solicitud.params.ordenId, vePrecios: vePrecios(solicitud) });

/** Lo que piden las pantallas de órdenes: qué elegir, lo pedido antes, el papel y el envío. */
export class PantallasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePantallas) {}

  opciones = (solicitud: FastifyRequest) => this.casosDeUso.opciones.ejecutar(operadorDe(solicitud));

  anteriores = async (solicitud: FastifyRequest<{ Querystring: ProveedorSolicitado }>) => {
    const pedidos = await this.casosDeUso.anteriores.ejecutar(operadorDe(solicitud), solicitud.query.proveedorId);
    return vePrecios(solicitud) ? pedidos : pedidos.map((p) => ({ ...p, precioUnitario: null }));
  };

  pdf = async (solicitud: ConOrden, respuesta: FastifyReply) => {
    const { nombre, contenido } = await this.casosDeUso.pdf.ejecutar(operadorDe(solicitud), pedido(solicitud));
    return respuesta
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${nombre}"`)
      .header('Cache-Control', 'private, no-store')
      .send(contenido);
  };

  envio = (solicitud: ConOrden) => this.casosDeUso.envio.ejecutar(operadorDe(solicitud), pedido(solicitud));

  correo = async (
    solicitud: FastifyRequest<{ Params: ParamsOrden; Body: CorreoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { params, body } = solicitud;
    await this.casosDeUso.correo.ejecutar(operadorDe(solicitud), { ordenId: params.ordenId, ...body });
    return respuesta.status(204).send();
  };
}
