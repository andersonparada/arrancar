import type { ConsultasDeReportes } from '../../aplicacion/puertos/puertos-de-reportes.js';
import { contingenciaDePlanilla, recibosSinCotizar } from './reportes-de-contingencia.drizzle.js';
import { personasParaContingencia } from './personas-de-contingencia.drizzle.js';
import { libroDeSalarios } from './libro-de-salarios.drizzle.js';
import { retirosAbiertos } from './retiros-abiertos.drizzle.js';
import { veLaEmpresaEntera } from './reportes.sql.js';
import {
  anticiposPorPagar,
  reintegrosSinTomar,
  condonacionesSinTomar,
  registradoYPagadoPorLaMisma,
  perdonadoOAnuladoPorLaMisma,
  anticiposSinConstancia,
  deudasDeDescuentosDeQuienSeFue,
  reintegrosPorPagar,
} from './reportes-de-descuentos.drizzle.js';
import { anuladosPorError, descuentosCondonados } from './reportes-de-condonados.drizzle.js';
import { isrRetenidoPorMes } from './reporte-de-isr.drizzle.js';
import {
  costoDeLaManoDeObra,
  finiquitosDelPeriodo,
  saldosDeProvisiones,
  sueldosPagadosYPorPagar,
} from './reportes-de-dinero.drizzle.js';
import { datosIncompletos, resumenDelIgss, sueldosNoDeducibles } from './reportes-de-personal.drizzle.js';

/**
 * Lee los reportes de §13 con SQL propio de Planilla dentro de la transacción del caso de uso: la base limita las
 * filas a la empresa y a las localidades y grupos que el usuario ve.
 */
export class ConsultasDeReportesDrizzle implements ConsultasDeReportes {
  libroDeSalarios = libroDeSalarios;
  resumenDelIgss = resumenDelIgss;
  datosIncompletos = datosIncompletos;
  sueldosNoDeducibles = sueldosNoDeducibles;
  contingenciaDePlanilla = contingenciaDePlanilla;
  recibosSinCotizar = recibosSinCotizar;
  personasParaContingencia = personasParaContingencia;
  costoDeLaManoDeObra = costoDeLaManoDeObra;
  saldosDeProvisiones = saldosDeProvisiones;
  sueldosPagadosYPorPagar = sueldosPagadosYPorPagar;
  retirosAbiertos = retirosAbiertos;
  veLaEmpresaEntera = veLaEmpresaEntera;
  isrRetenidoPorMes = isrRetenidoPorMes;
  finiquitosDelPeriodo = finiquitosDelPeriodo;
  descuentosCondonados = descuentosCondonados;
  anuladosPorError = anuladosPorError;
  registradoYPagadoPorLaMisma = registradoYPagadoPorLaMisma;
  perdonadoOAnuladoPorLaMisma = perdonadoOAnuladoPorLaMisma;
  anticiposSinConstancia = anticiposSinConstancia;
  deudasDeDescuentosDeQuienSeFue = deudasDeDescuentosDeQuienSeFue;
  anticiposPorPagar = anticiposPorPagar;
  reintegrosPorPagar = reintegrosPorPagar;
  reintegrosSinTomar = reintegrosSinTomar;
  condonacionesSinTomar = condonacionesSinTomar;
}
