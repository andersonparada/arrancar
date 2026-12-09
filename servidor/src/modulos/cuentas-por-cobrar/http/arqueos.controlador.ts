import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularArqueo } from '../aplicacion/casos-uso/arqueos/anular-arqueo.js';
import type { ListarArqueos } from '../aplicacion/casos-uso/arqueos/listar-arqueos.js';
import type { ObtenerArqueo } from '../aplicacion/casos-uso/arqueos/obtener-arqueo.js';
import type { ObtenerResumenDelTurno } from '../aplicacion/casos-uso/arqueos/obtener-resumen-del-turno.js';
import type { RegistrarArqueo } from '../aplicacion/casos-uso/arqueos/registrar-arqueo.js';
import type { CerrarTurno } from '../aplicacion/casos-uso/turnos/cerrar-turno.js';
import type { ReabrirTurno } from '../aplicacion/casos-uso/turnos/reabrir-turno.js';
import type {
  AnularArqueoSolicitado,
  FiltroDeArqueosSolicitado,
  ParamsArqueo,
  ParamsTurnoDeArqueo,
  ReabrirTurnoSolicitado,
  RegistrarArqueoSolicitado,
} from './arqueos.esquemas-http.js';

export interface CasosDeUsoDeArqueos {
  listar: ListarArqueos;
  obtener: ObtenerArqueo;
  registrar: RegistrarArqueo;
  anular: AnularArqueo;
  resumen: ObtenerResumenDelTurno;
  cerrar: CerrarTurno;
  reabrir: ReabrirTurno;
}

/** Traduce las peticiones HTTP de arqueos y del cierre de turnos a casos de uso; no contiene reglas de negocio. */
export class ArqueosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeArqueos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeArqueosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      turnoId: solicitud.query.turnoId ?? null,
      cajaId: solicitud.query.cajaId ?? null,
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsArqueo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.arqueoId);

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsTurnoDeArqueo; Body: RegistrarArqueoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const arqueo = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      turnoId: solicitud.params.turnoId,
    });
    return respuesta.status(201).send(arqueo);
  };

  anular = async (
    solicitud: FastifyRequest<{ Params: ParamsArqueo; Body: AnularArqueoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      arqueoId: solicitud.params.arqueoId,
      solicitud: solicitud.body,
    });
    return respuesta.status(204).send();
  };

  resumen = (solicitud: FastifyRequest<{ Params: ParamsTurnoDeArqueo }>) =>
    this.casosDeUso.resumen.ejecutar(operadorDe(solicitud), solicitud.params.turnoId);

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsTurnoDeArqueo }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), solicitud.params.turnoId);

  reabrir = (solicitud: FastifyRequest<{ Params: ParamsTurnoDeArqueo; Body: ReabrirTurnoSolicitado }>) =>
    this.casosDeUso.reabrir.ejecutar(operadorDe(solicitud), {
      turnoId: solicitud.params.turnoId,
      solicitud: solicitud.body,
    });
}
