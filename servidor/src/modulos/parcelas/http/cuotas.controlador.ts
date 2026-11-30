import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { DesmarcarCuota } from '../aplicacion/casos-uso/cuotas/desmarcar-cuota.js';
import type { ListarCuotas } from '../aplicacion/casos-uso/cuotas/listar-cuotas.js';
import type { MarcarCuota } from '../aplicacion/casos-uso/cuotas/marcar-cuota.js';
import type { OmitirCuota } from '../aplicacion/casos-uso/cuotas/omitir-cuota.js';
import type {
  FiltrosDeCuotasSolicitados,
  MarcaDeCuotaSolicitada,
  OmisionDeCuotaSolicitada,
  ParamsCuota,
} from './cuotas.esquemas-http.js';

export interface CasosDeUsoDeCuotas {
  listar: ListarCuotas;
  marcar: MarcarCuota;
  desmarcar: DesmarcarCuota;
  omitir: OmitirCuota;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CuotasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCuotas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeCuotasSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  marcar = (solicitud: FastifyRequest<{ Params: ParamsCuota; Body: MarcaDeCuotaSolicitada }>) =>
    this.casosDeUso.marcar.ejecutar(operadorDe(solicitud), {
      cuotaId: solicitud.params.cuotaId,
      solicitud: solicitud.body,
    });

  desmarcar = (solicitud: FastifyRequest<{ Params: ParamsCuota }>) =>
    this.casosDeUso.desmarcar.ejecutar(operadorDe(solicitud), solicitud.params.cuotaId);

  omitir = (solicitud: FastifyRequest<{ Params: ParamsCuota; Body: OmisionDeCuotaSolicitada }>) =>
    this.casosDeUso.omitir.ejecutar(operadorDe(solicitud), {
      cuotaId: solicitud.params.cuotaId,
      solicitud: solicitud.body,
    });
}
