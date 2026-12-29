import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CerrarEjercicio } from '../aplicacion/casos-uso/ejercicios/cerrar-ejercicio.js';
import type { ConsultarCierreDeEjercicio } from '../aplicacion/casos-uso/ejercicios/consultar-cierre-de-ejercicio.js';
import type { ReabrirEjercicio } from '../aplicacion/casos-uso/ejercicios/reabrir-ejercicio.js';
import type { RevisarCierreDeEjercicio } from '../aplicacion/casos-uso/ejercicios/revisar-cierre-de-ejercicio.js';
import type {
  CierreDeEjercicioSolicitado,
  ParamsDeEjercicio,
  ReaperturaDeEjercicioSolicitada,
} from './ejercicios.esquemas-http.js';

export interface CasosDeUsoDeEjercicios {
  consultar: ConsultarCierreDeEjercicio;
  revisar: RevisarCierreDeEjercicio;
  cerrar: CerrarEjercicio;
  reabrir: ReabrirEjercicio;
}

const veCifras = (solicitud: FastifyRequest) => solicitud.contexto?.permisos.has('contabilidad.reportes.ver') ?? false;

/** Traduce las peticiones HTTP del cierre del año a casos de uso; no contiene reglas de negocio. */
export class EjerciciosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeEjercicios) {}

  consultar = (solicitud: FastifyRequest<{ Params: ParamsDeEjercicio }>) =>
    this.casosDeUso.consultar.ejecutar(operadorDe(solicitud), solicitud.params.ejercicio, {
      veCifras: veCifras(solicitud),
    });

  revisar = (solicitud: FastifyRequest<{ Params: ParamsDeEjercicio }>) =>
    this.casosDeUso.revisar.ejecutar(operadorDe(solicitud), solicitud.params.ejercicio, {
      veCifras: veCifras(solicitud),
    });

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsDeEjercicio; Body: CierreDeEjercicioSolicitado }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), solicitud.params.ejercicio, solicitud.body);

  reabrir = (solicitud: FastifyRequest<{ Params: ParamsDeEjercicio; Body: ReaperturaDeEjercicioSolicitada }>) =>
    this.casosDeUso.reabrir.ejecutar(operadorDe(solicitud), solicitud.params.ejercicio, {
      motivo: solicitud.body.motivo,
      veCifras: veCifras(solicitud),
      vePartidas: solicitud.contexto?.permisos.has('contabilidad.partidas.ver') ?? false,
    });
}
