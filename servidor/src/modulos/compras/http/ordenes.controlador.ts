import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularOrden } from '../aplicacion/casos-uso/ordenes/anular-orden.js';
import type { CerrarLinea } from '../aplicacion/casos-uso/ordenes/cerrar-linea.js';
import type { CerrarOrden } from '../aplicacion/casos-uso/ordenes/cerrar-orden.js';
import type {
  ListarOrdenes,
  ListarVersionesDeOrden,
  ObtenerOrden,
} from '../aplicacion/casos-uso/ordenes/consultar-ordenes.js';
import type { CorregirOrden } from '../aplicacion/casos-uso/ordenes/corregir-orden.js';
import type { CrearOrden } from '../aplicacion/casos-uso/ordenes/crear-orden.js';
import type { EliminarOrden } from '../aplicacion/casos-uso/ordenes/eliminar-orden.js';
import type { EnviarOrden } from '../aplicacion/casos-uso/ordenes/enviar-orden.js';
import type { OrdenDto } from '../aplicacion/dto/orden.dto.js';
import { ordenSinPrecios, resumenSinPrecios, versionSinPrecios } from '../aplicacion/dto/sin-precios.js';
import { VER_PRECIOS } from '../permisos.js';
import type {
  CorreccionSolicitada,
  EnvioSolicitado,
  FiltroSolicitado,
  DesenlaceSolicitado,
  OrdenSolicitada,
  ParamsLinea,
  ParamsOrden,
  RevisionVista,
} from './ordenes.esquemas-http.js';

export interface CasosDeUsoDeOrdenes {
  listar: ListarOrdenes;
  obtener: ObtenerOrden;
  versiones: ListarVersionesDeOrden;
  crear: CrearOrden;
  corregir: CorregirOrden;
  enviar: EnviarOrden;
  cerrar: CerrarOrden;
  cerrarLinea: CerrarLinea;
  anular: AnularOrden;
  eliminar: EliminarOrden;
}

type ConOrden = FastifyRequest<{ Params: ParamsOrden }>;
type ConMotivo = FastifyRequest<{ Params: ParamsOrden; Body: DesenlaceSolicitado }>;

const vePrecios = (solicitud: FastifyRequest) => contextoDe(solicitud).permisos.has(VER_PRECIOS);

const visible = (solicitud: FastifyRequest, orden: OrdenDto) => (vePrecios(solicitud) ? orden : ordenSinPrecios(orden));

const pedido = (solicitud: ConMotivo) => ({ ordenId: solicitud.params.ordenId, ...solicitud.body });

/** Traduce las peticiones HTTP a casos de uso y quita los precios a quien no los ve. */
export class OrdenesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeOrdenes) {}

  listar = async (solicitud: FastifyRequest<{ Querystring: FiltroSolicitado }>) => {
    const ordenes = await this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);
    return vePrecios(solicitud) ? ordenes : ordenes.map(resumenSinPrecios);
  };

  obtener = async (solicitud: ConOrden) =>
    visible(solicitud, await this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.ordenId));

  versiones = async (solicitud: ConOrden) => {
    const versiones = await this.casosDeUso.versiones.ejecutar(operadorDe(solicitud), solicitud.params.ordenId);
    return vePrecios(solicitud) ? versiones : versiones.map(versionSinPrecios);
  };

  crear = async (solicitud: FastifyRequest<{ Body: OrdenSolicitada }>, respuesta: FastifyReply) => {
    const orden = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(orden);
  };

  corregir = (solicitud: FastifyRequest<{ Params: ParamsOrden; Body: CorreccionSolicitada }>) =>
    this.casosDeUso.corregir.ejecutar(operadorDe(solicitud), {
      ordenId: solicitud.params.ordenId,
      solicitud: solicitud.body,
    });

  enviar = async (solicitud: FastifyRequest<{ Params: ParamsOrden; Body: EnvioSolicitado }>) => {
    const { params, body } = solicitud;
    const pedido = { ordenId: params.ordenId, revision: body.revision };
    return visible(solicitud, await this.casosDeUso.enviar.ejecutar(operadorDe(solicitud), pedido));
  };

  cerrar = async (solicitud: ConMotivo) =>
    visible(solicitud, await this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), pedido(solicitud)));

  anular = async (solicitud: ConMotivo) =>
    visible(solicitud, await this.casosDeUso.anular.ejecutar(operadorDe(solicitud), pedido(solicitud)));

  cerrarLinea = async (solicitud: FastifyRequest<{ Params: ParamsLinea; Body: DesenlaceSolicitado }>) => {
    const pedido = { ...solicitud.params, ...solicitud.body };
    return visible(solicitud, await this.casosDeUso.cerrarLinea.ejecutar(operadorDe(solicitud), pedido));
  };

  eliminar = async (
    solicitud: FastifyRequest<{ Params: ParamsOrden; Body: RevisionVista }>,
    respuesta: FastifyReply,
  ) => {
    const borrado = { ordenId: solicitud.params.ordenId, revision: solicitud.body.revision };
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), borrado);
    return respuesta.status(204).send();
  };
}
