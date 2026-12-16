import type { ConsultasDeReportes } from '../../aplicacion/puertos/puertos-de-reportes.js';
import { contingenciaLaboral } from './reportes-de-contingencia.drizzle.js';
import {
  costoDeLaManoDeObra,
  finiquitosDelPeriodo,
  isrRetenidoPorMes,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
} from './reportes-de-dinero.drizzle.js';
import {
  datosIncompletos,
  libroDeSalarios,
  resumenDelIgss,
  sueldosNoDeducibles,
} from './reportes-de-personal.drizzle.js';

/**
 * Lee los reportes de §13 con SQL propio de Planilla dentro de la transacción del caso de uso: la base limita las
 * filas a la empresa y a las localidades y grupos que el usuario ve.
 */
export class ConsultasDeReportesDrizzle implements ConsultasDeReportes {
  libroDeSalarios = libroDeSalarios;
  resumenDelIgss = resumenDelIgss;
  datosIncompletos = datosIncompletos;
  sueldosNoDeducibles = sueldosNoDeducibles;
  contingenciaLaboral = contingenciaLaboral;
  costoDeLaManoDeObra = costoDeLaManoDeObra;
  saldosDeProvisiones = saldosDeProvisiones;
  sueldosPagadosYPorPagar = sueldosPagadosYPorPagar;
  isrRetenidoPorMes = isrRetenidoPorMes;
  finiquitosDelPeriodo = finiquitosDelPeriodo;
}
