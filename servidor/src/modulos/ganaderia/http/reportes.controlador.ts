import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ReporteDeGanaderia } from '../aplicacion/casos-uso/reportes/dependencias-de-reportes.js';
import type { ClaveDeReporte } from './reportes.definiciones.js';

/** Un reporte por clave; cada uno recibe lo que llega en la ruta y en la consulta, ya validado por su esquema. */
export type CasosDeUsoDeReportes = Record<ClaveDeReporte, ReporteDeGanaderia<object, unknown>>;

/** Traduce las consultas de los reportes de Ganadería a sus casos de uso; no contiene reglas de negocio. */
export class ReportesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeReportes) {}

  consultar = (clave: ClaveDeReporte) => (solicitud: FastifyRequest) =>
    this.casosDeUso[clave].ejecutar(operadorDe(solicitud), {
      ...(solicitud.query as object),
      ...(solicitud.params as object),
    });
}
