import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe, empresaActivaDe } from '../../compartido/http/contexto-de-la-solicitud.js';
import type { ConsultarAvanceDePuestaEnMarcha } from '../aplicacion/casos-uso/consultar-avance-de-puesta-en-marcha.js';

export class PuestaEnMarchaControlador {
  constructor(private readonly consultarAvance: ConsultarAvanceDePuestaEnMarcha) {}

  avance = async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const { modulosActivos, permisos } = contextoDe(solicitud);
    const avance = await this.consultarAvance.ejecutar({
      empresa: empresaActivaDe(solicitud),
      modulosActivos,
      permisos,
    });
    return respuesta.header('Cache-Control', 'private, no-store').send(avance);
  };
}
