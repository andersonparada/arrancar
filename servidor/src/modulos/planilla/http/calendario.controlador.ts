import type { FastifyRequest } from 'fastify';
import type { ListarAsuetosDelAnio } from '../aplicacion/casos-uso/listar-asuetos-del-anio.js';

export class CalendarioControlador {
  constructor(private readonly listarAsuetos: ListarAsuetosDelAnio) {}

  listar = (solicitud: FastifyRequest<{ Querystring: { anio: number } }>) =>
    this.listarAsuetos.ejecutar(solicitud.query.anio);
}
