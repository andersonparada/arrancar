import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarFunciones } from '../aplicacion/casos-uso/funciones/cambiar-funciones.js';
import type { ObtenerFunciones } from '../aplicacion/casos-uso/funciones/obtener-funciones.js';
import type { CambioDeFuncionesSolicitado } from './funciones.esquemas-http.js';

export interface CasosDeUsoDeFunciones {
  obtener: ObtenerFunciones;
  cambiar: CambiarFunciones;
}

/** Traduce la pantalla «Funciones de Ventas y cobros» (ver y cambiar lo que la empresa enciende) a casos de uso. */
export class FuncionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeFunciones) {}

  obtener = (solicitud: FastifyRequest) => this.casosDeUso.obtener.ejecutar(operadorDe(solicitud));

  cambiar = (solicitud: FastifyRequest<{ Body: CambioDeFuncionesSolicitado }>) =>
    this.casosDeUso.cambiar.ejecutar(operadorDe(solicitud), solicitud.body);
}
