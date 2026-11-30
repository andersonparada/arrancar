import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AbrirDisputa } from '../aplicacion/casos-uso/disputas/abrir-disputa.js';
import type { CerrarDisputa } from '../aplicacion/casos-uso/disputas/cerrar-disputa.js';
import type {
  AclaracionDeDisputaSolicitada,
  AperturaDeDisputaSolicitada,
  ParamsDeDisputa,
  RetiroDeDisputaSolicitado,
} from './disputas.esquemas-http.js';

export interface CasosDeUsoDeDisputas {
  abrir: AbrirDisputa;
  cerrar: CerrarDisputa;
}

type Solicitud<Cuerpo> = FastifyRequest<{ Params: ParamsDeDisputa; Body: Cuerpo }>;

/** Controlador delgado de las disputas de anulación: traduce la solicitud y llama al caso de uso. */
export class DisputasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDisputas) {}

  abrir = (solicitud: Solicitud<AperturaDeDisputaSolicitada>) =>
    this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), {
      documentoId: solicitud.params.documentoId,
      ...solicitud.body,
    });

  retirar = async (solicitud: Solicitud<RetiroDeDisputaSolicitado>) => {
    await this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), {
      documentoId: solicitud.params.documentoId,
      resultado: 'retirada',
      motivo: solicitud.body.motivo,
    });
    return { retirada: true };
  };

  aclarar = async (solicitud: Solicitud<AclaracionDeDisputaSolicitada>) => {
    await this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), {
      documentoId: solicitud.params.documentoId,
      resultado: 'aclarada',
      ...solicitud.body,
    });
    return { aclarada: true };
  };
}
