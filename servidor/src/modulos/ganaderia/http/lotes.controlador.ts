import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarLote } from '../aplicacion/casos-uso/lotes/actualizar-lote.js';
import type { AgregarAlLote } from '../aplicacion/casos-uso/lotes/agregar-al-lote.js';
import type { CerrarLote } from '../aplicacion/casos-uso/lotes/cerrar-lote.js';
import type { CrearLote } from '../aplicacion/casos-uso/lotes/crear-lote.js';
import type { EliminarLote } from '../aplicacion/casos-uso/lotes/eliminar-lote.js';
import type { ListarLotes } from '../aplicacion/casos-uso/lotes/listar-lotes.js';
import type { ObtenerLote } from '../aplicacion/casos-uso/lotes/obtener-lote.js';
import type { ReabrirLote } from '../aplicacion/casos-uso/lotes/reabrir-lote.js';
import type { SacarDelLote } from '../aplicacion/casos-uso/lotes/sacar-del-lote.js';
import type {
  AnimalesEnLoteSolicitados,
  CierreDeLoteSolicitado,
  EdicionDeLoteSolicitada,
  FiltroDeLotesSolicitado,
  LoteSolicitado,
  ParamsLote,
} from './lotes.esquemas-http.js';

export interface CasosDeUsoDeLotes {
  listar: ListarLotes;
  obtener: ObtenerLote;
  crear: CrearLote;
  actualizar: ActualizarLote;
  eliminar: EliminarLote;
  cerrar: CerrarLote;
  reabrir: ReabrirLote;
  agregar: AgregarAlLote;
  sacar: SacarDelLote;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class LotesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeLotes) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeLotesSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsLote }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.loteId);

  crear = async (solicitud: FastifyRequest<{ Body: LoteSolicitado }>, respuesta: FastifyReply) => {
    const lote = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(lote);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsLote; Body: EdicionDeLoteSolicitada }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      loteId: solicitud.params.loteId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsLote }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.loteId);
    return respuesta.status(204).send();
  };

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsLote; Body: CierreDeLoteSolicitado }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), {
      loteId: solicitud.params.loteId,
      solicitud: solicitud.body,
    });

  reabrir = (solicitud: FastifyRequest<{ Params: ParamsLote }>) =>
    this.casosDeUso.reabrir.ejecutar(operadorDe(solicitud), solicitud.params.loteId);

  agregarAnimales = (solicitud: FastifyRequest<{ Params: ParamsLote; Body: AnimalesEnLoteSolicitados }>) =>
    this.casosDeUso.agregar.ejecutar(operadorDe(solicitud), {
      loteId: solicitud.params.loteId,
      solicitud: solicitud.body,
    });

  sacarAnimales = (solicitud: FastifyRequest<{ Params: ParamsLote; Body: AnimalesEnLoteSolicitados }>) =>
    this.casosDeUso.sacar.ejecutar(operadorDe(solicitud), {
      loteId: solicitud.params.loteId,
      solicitud: solicitud.body,
    });
}
