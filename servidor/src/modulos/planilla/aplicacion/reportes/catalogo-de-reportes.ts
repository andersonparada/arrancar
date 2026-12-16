import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import {
  costoDeLaManoDeObra,
  finiquitosDelPeriodo,
  isrRetenidoPorMes,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
} from './reportes-de-dinero.js';
import {
  contingenciaLaboral,
  datosIncompletos,
  libroDeSalarios,
  resumenDelIgss,
  sueldosNoDeducibles,
} from './reportes-de-personal.js';

/** Los reportes de §13 que se pueden pedir por su clave (`/planilla/reportes/<clave>`). */
export const CATALOGO_DE_REPORTES: readonly DefinicionDeReporte[] = [
  libroDeSalarios,
  resumenDelIgss,
  datosIncompletos,
  sueldosNoDeducibles,
  contingenciaLaboral,
  costoDeLaManoDeObra,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
  isrRetenidoPorMes,
  finiquitosDelPeriodo,
];
