import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import {
  costoDeLaManoDeObra,
  finiquitosDelPeriodo,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
} from './reportes-de-dinero.js';
import { contingenciaLaboral } from './reportes-de-contingencia.js';
import { cuadrillasYSusJornadas } from './reportes-de-cuadrillas.js';
import { complementosPorPersona, trabajoPorDia } from './reportes-del-dia.js';
import { libroDeSalarios } from './libro-de-salarios.js';
import { isrRetenidoPorMes } from './reporte-de-isr.js';
import { datosIncompletos, resumenDelIgss, sueldosNoDeducibles } from './reportes-de-personal.js';

import {
  anticiposPorPagar,
  descuentosCondonados,
  novedadesDeDescuentosSinTomar,
  registradoYPagadoPorLaMisma,
  reintegrosPorPagar,
} from './reportes-de-descuentos.js';

/** Los reportes de §13 que se pueden pedir por su clave (`/planilla/reportes/<clave>`). */
export const CATALOGO_DE_REPORTES: readonly DefinicionDeReporte[] = [
  libroDeSalarios,
  resumenDelIgss,
  datosIncompletos,
  sueldosNoDeducibles,
  cuadrillasYSusJornadas,
  trabajoPorDia,
  complementosPorPersona,
  contingenciaLaboral,
  costoDeLaManoDeObra,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
  isrRetenidoPorMes,
  finiquitosDelPeriodo,
  descuentosCondonados,
  registradoYPagadoPorLaMisma,
  anticiposPorPagar,
  reintegrosPorPagar,
  novedadesDeDescuentosSinTomar,
];
