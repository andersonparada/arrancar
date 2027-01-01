import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AceptarDiferencias } from '../aplicacion/casos-uso/facturas/aceptar-diferencias.js';
import type {
  ConsultarFacturasDeOrden,
  CotejarDocumento,
} from '../aplicacion/casos-uso/facturas/consultar-facturas.js';
import type { DesligarFacturaDeOrden } from '../aplicacion/casos-uso/facturas/desligar-factura.js';
import type { LigarEnBodegaLoQueLlego } from '../aplicacion/casos-uso/facturas/ligar-lo-que-llego.js';
import type { LigarFacturaAOrden } from '../aplicacion/casos-uso/facturas/ligar-factura.js';
import type { ListarFacturasPorLigar } from '../aplicacion/casos-uso/facturas/listar-por-ligar.js';
import { VER_PRECIOS } from '../permisos.js';
import type * as Solicitado from './facturas.esquemas-http.js';

export interface CasosDeUsoDeFacturas {
  porLigar: ListarFacturasPorLigar;
  deLaOrden: ConsultarFacturasDeOrden;
  cotejar: CotejarDocumento;
  ligar: LigarFacturaAOrden;
  desligar: DesligarFacturaDeOrden;
  aceptar: AceptarDiferencias;
  enBodega: LigarEnBodegaLoQueLlego;
}

const vePrecios = (solicitud: FastifyRequest) => contextoDe(solicitud).permisos.has(VER_PRECIOS);
const veCostos = (solicitud: FastifyRequest) => contextoDe(solicitud).permisos.has('inventarios.costos.ver');

/** Traduce las peticiones HTTP de las facturas ligadas; los montos solo salen para quien ve precios. */
export class FacturasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeFacturas) {}

  porLigar = (solicitud: FastifyRequest<{ Querystring: Solicitado.ParamsDeLaOrden }>) =>
    this.casosDeUso.porLigar.ejecutar(operadorDe(solicitud), solicitud.query.ordenId);

  deLaOrden = (solicitud: FastifyRequest<{ Params: Solicitado.ParamsDeLaOrden }>) =>
    this.casosDeUso.deLaOrden.ejecutar(operadorDe(solicitud), solicitud.params.ordenId, vePrecios(solicitud));

  cotejar = (solicitud: FastifyRequest<{ Params: Solicitado.ParamsDelDocumento }>) =>
    this.casosDeUso.cotejar.ejecutar(operadorDe(solicitud), solicitud.params.documentoId, vePrecios(solicitud));

  ligar = async (
    solicitud: FastifyRequest<{ Params: Solicitado.ParamsDelDocumento; Body: Solicitado.LigaDeFacturaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = {
      documentoId: solicitud.params.documentoId,
      solicitud: solicitud.body,
      verCostos: veCostos(solicitud),
    };
    return respuesta.status(201).send(await this.casosDeUso.ligar.ejecutar(operadorDe(solicitud), pedido));
  };

  enBodega = (
    solicitud: FastifyRequest<{ Params: Solicitado.ParamsDeLaLiga; Body: Solicitado.EnBodegaSolicitado }>,
  ) => {
    const pedido = { ...solicitud.body, ligaId: solicitud.params.ligaId, verCostos: veCostos(solicitud) };
    return this.casosDeUso.enBodega.ejecutar(operadorDe(solicitud), pedido);
  };

  desligar = async (
    solicitud: FastifyRequest<{ Params: Solicitado.ParamsDeLaLiga; Body: Solicitado.DesligarSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { ligaId: solicitud.params.ligaId, motivo: solicitud.body.motivo };
    await this.casosDeUso.desligar.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.status(204).send();
  };

  aceptar = async (
    solicitud: FastifyRequest<{ Params: Solicitado.ParamsDelDocumento; Body: Solicitado.AceptarSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { documentoId: solicitud.params.documentoId, ...solicitud.body };
    await this.casosDeUso.aceptar.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.status(204).send();
  };
}
