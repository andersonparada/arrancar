import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarEntradasParaLigar } from '../aplicacion/casos-uso/ligas/consultar-entradas-para-ligar.js';
import type { ConsultarSalidaSinFactura } from '../aplicacion/casos-uso/ligas/consultar-salida-sin-factura.js';
import type { DarDeBaja } from '../aplicacion/casos-uso/ligas/dar-de-baja.js';
import type { DesligarFactura } from '../aplicacion/casos-uso/ligas/desligar-factura.js';
import type { DeshacerBaja } from '../aplicacion/casos-uso/ligas/deshacer-baja.js';
import type { LigarFactura } from '../aplicacion/casos-uso/ligas/ligar-factura.js';
import type * as Solicitado from './ligas.esquemas-http.js';
import type { AnulacionSolicitada, ParamsDocumento } from './movimientos.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeLigas {
  ligar: LigarFactura;
  desligar: DesligarFactura;
  darDeBaja: DarDeBaja;
  deshacerBaja: DeshacerBaja;
  sinFactura: ConsultarSalidaSinFactura;
  paraLigar: ConsultarEntradasParaLigar;
}

/** Traduce las peticiones HTTP de ligar y dar de baja a casos de uso; no contiene reglas de negocio. */
export class LigasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeLigas) {}

  ligar = async (
    solicitud: FastifyRequest<{ Body: Solicitado.LigaSolicitada; Querystring: Solicitado.EnsayoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const ensayo = solicitud.query.ensayo === 'true';
    const pedido = { solicitud: solicitud.body, ensayo, verCostos: vistaDe(solicitud).verCostos };
    const liga = await this.casosDeUso.ligar.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.code(ensayo ? 200 : 201).send(liga);
  };

  desligar = async (
    solicitud: FastifyRequest<{ Params: Solicitado.ParamsLiga; Body: AnulacionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { ligaId: solicitud.params.ligaId, motivo: solicitud.body.motivo };
    await this.casosDeUso.desligar.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.code(204).send();
  };

  darDeBaja = async (
    solicitud: FastifyRequest<{ Params: ParamsDocumento; Body: Solicitado.BajaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const { documentoId } = solicitud.params;
    const pedido = { documentoId, solicitud: solicitud.body, verCostos: vistaDe(solicitud).verCostos };
    await this.casosDeUso.darDeBaja.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.code(204).send();
  };

  deshacerBaja = async (
    solicitud: FastifyRequest<{ Params: Solicitado.ParamsBaja; Body: AnulacionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { bajaId: solicitud.params.bajaId, motivo: solicitud.body.motivo };
    await this.casosDeUso.deshacerBaja.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.code(204).send();
  };

  paraLigar = (solicitud: FastifyRequest<{ Querystring: Solicitado.ParaLigarSolicitado }>) =>
    this.casosDeUso.paraLigar.ejecutar(operadorDe(solicitud), solicitud.query.documentoDeCompraId, vistaDe(solicitud));

  sinFactura = (
    solicitud: FastifyRequest<{ Params: ParamsDocumento; Querystring: Solicitado.SinFacturaSolicitada }>,
  ) => {
    const pedido = { documentoId: solicitud.params.documentoId, total: solicitud.query.total ?? null };
    return this.casosDeUso.sinFactura.ejecutar(operadorDe(solicitud), pedido);
  };
}
