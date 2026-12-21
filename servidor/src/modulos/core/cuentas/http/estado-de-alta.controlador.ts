import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDeSoporteDe } from '../../compartido/http/operador-de-la-solicitud.js';
import type { ConsultarEstadoDeAlta } from '../aplicacion/casos-uso/consultar-estado-de-alta.js';
import type { ParamsCuenta } from './cuentas.esquemas-http.js';

/** La guía de soporte «Alta de un cliente»: una cuenta a la vez, a demanda. */
export class EstadoDeAltaControlador {
  constructor(private readonly consultar: ConsultarEstadoDeAlta) {}

  estado = async (solicitud: FastifyRequest<{ Params: ParamsCuenta }>, respuesta: FastifyReply) => {
    const estado = await this.consultar.ejecutar({
      operador: operadorDeSoporteDe(solicitud),
      cuentaId: solicitud.params.cuentaId,
      direccionIp: solicitud.ip,
    });
    return respuesta.header('Cache-Control', 'private, no-store').send(estado);
  };
}
