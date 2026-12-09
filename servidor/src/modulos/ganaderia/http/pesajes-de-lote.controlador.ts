import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { EditarPesajeDeLote } from '../aplicacion/casos-uso/pesajes/editar-pesaje-de-lote.js';
import type { EliminarPesajeDeLote } from '../aplicacion/casos-uso/pesajes/eliminar-pesaje-de-lote.js';
import type { HistorialDePesosDelLote } from '../aplicacion/casos-uso/pesajes/historial-de-pesos-del-lote.js';
import type { RegistrarPesajeDeLote } from '../aplicacion/casos-uso/pesajes/registrar-pesaje-de-lote.js';
import type { ParamsLoteConPesajes, ParamsPesajeDeLote, PesajeDeLoteSolicitado } from './pesajes.esquemas-http.js';

export interface CasosDeUsoDePesajesDeLote {
  historial: HistorialDePesosDelLote;
  registrar: RegistrarPesajeDeLote;
  editar: EditarPesajeDeLote;
  eliminar: EliminarPesajeDeLote;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PesajesDeLoteControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePesajesDeLote) {}

  historial = (solicitud: FastifyRequest<{ Params: ParamsLoteConPesajes }>) =>
    this.casosDeUso.historial.ejecutar(operadorDe(solicitud), solicitud.params.loteId);

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsLoteConPesajes; Body: PesajeDeLoteSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const pesaje = await this.casosDeUso.registrar.ejecutar(
      operadorDe(solicitud),
      solicitud.params.loteId,
      solicitud.body,
    );
    return respuesta.status(201).send(pesaje);
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsPesajeDeLote; Body: PesajeDeLoteSolicitado }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), solicitud.params.pesajeId, solicitud.body);

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsPesajeDeLote }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.pesajeId);
    return respuesta.status(204).send();
  };
}
