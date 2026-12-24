import type { FastifyRequest } from 'fastify';
import type { ListarBitacoraReciente, TipoDeEntrada } from '../aplicacion/casos-uso/listar-bitacora-reciente.js';

export class BitacoraControlador {
  constructor(private readonly casosDeUso: { listarReciente: ListarBitacoraReciente }) {}

  listarReciente = (solicitud: FastifyRequest<{ Querystring: { tipo?: TipoDeEntrada } }>) =>
    this.casosDeUso.listarReciente.ejecutar(solicitud.query.tipo);
}
