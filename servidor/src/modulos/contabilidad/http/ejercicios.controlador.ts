import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CerrarEjercicio } from '../aplicacion/casos-uso/ejercicios/cerrar-ejercicio.js';
import type { RevisarCierreDeEjercicio } from '../aplicacion/casos-uso/ejercicios/revisar-cierre-de-ejercicio.js';
import type { CierreDeEjercicioSolicitado, ParamsDeEjercicio } from './ejercicios.esquemas-http.js';

export interface CasosDeUsoDeEjercicios {
  revisar: RevisarCierreDeEjercicio;
  cerrar: CerrarEjercicio;
}

const veCifras = (solicitud: FastifyRequest) => solicitud.contexto?.permisos.has('contabilidad.reportes.ver') ?? false;

/** Traduce las peticiones HTTP del cierre del año a casos de uso; no contiene reglas de negocio. */
export class EjerciciosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeEjercicios) {}

  revisar = (solicitud: FastifyRequest<{ Params: ParamsDeEjercicio }>) =>
    this.casosDeUso.revisar.ejecutar(operadorDe(solicitud), solicitud.params.ejercicio, {
      veCifras: veCifras(solicitud),
    });

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsDeEjercicio; Body: CierreDeEjercicioSolicitado }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), solicitud.params.ejercicio, solicitud.body);
}
