import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import {
  costoDeLaManoDeObra,
  finiquitosDelPeriodo,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
} from './reportes-de-dinero.js';
import { contingenciaLaboral } from './reportes-de-contingencia.js';
import { cuadrillasYSusJornadas } from './reportes-de-cuadrillas.js';
import { libroDeSalarios } from './libro-de-salarios.js';
import { isrRetenidoPorMes } from './reporte-de-isr.js';
import { datosIncompletos, resumenDelIgss, sueldosNoDeducibles } from './reportes-de-personal.js';

/** Los reportes de §13 que se pueden pedir por su clave (`/planilla/reportes/<clave>`). */
export const CATALOGO_DE_REPORTES: readonly DefinicionDeReporte[] = [
  libroDeSalarios,
  resumenDelIgss,
  datosIncompletos,
  sueldosNoDeducibles,
  cuadrillasYSusJornadas,
  contingenciaLaboral,
  costoDeLaManoDeObra,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
  isrRetenidoPorMes,
  finiquitosDelPeriodo,
];
