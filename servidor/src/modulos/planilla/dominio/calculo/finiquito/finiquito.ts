import type { AvisoDeRecibo } from '../salida.js';
import { avisosDeLosPeriodosAnteriores, avisosDePagoMayorQueElPendiente } from './avisos-de-periodos-anteriores.js';
import { avisosDeComisionDeLaVentana } from './comisiones-de-la-ventana.js';
import { inicioDelPeriodoDeLaPrestacion } from './fechas.js';
import { ventanaNominalDeVacaciones } from './salario-de-vacaciones.js';
import { avisosDeAniosAnteriores, avisosDelAdelanto, avisosDelMinimo } from './avisos-de-vacaciones.js';
import { faltaHistorial } from './promedios.js';
import { saldoQueCubre } from './saldo-inicial.js';
import { computosDeUnaPrestacionAnual } from './aguinaldo-y-bono-14.js';
import { computoDeVacaciones } from './vacaciones.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, ResultadoDeFiniquito } from './tipos.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

/** Lo que las suspensiones dejan por revisar, cada aviso una sola vez. */
function avisosDeSuspension(computos: readonly ComputoDeFiniquito[]): AvisoDeRecibo[] {
  // En las vacaciones los días suspendidos se miden contra los de la ventana, no contra los del año de servicio.
  const codigos = computos.flatMap(({ parametros, diasComputados }) => [
    ...(parametros['diasSuspendidosSinDeclarar'] === true ? ['dias_suspendidos_sin_declarar'] : []),
    ...(parametros['diasSuspendidosSinCorregir'] === undefined ? [] : ['suspension_con_promedio_de_sueldo']),
    ...(parametros['diasSuspendidos'] === Number(parametros['diasDeLaVentana'] ?? diasComputados)
      ? ['periodo_completo_suspendido']
      : []),
  ]);
  return [...new Set(codigos)].map(aviso);
}

/** Los años anteriores y, a quien gana comisión, la historia con que se promedió. */
function avisosDeVacacionesDe(entrada: EntradaDeFiniquito, computos: readonly ComputoDeFiniquito[]): AvisoDeRecibo[] {
  const sinSuAnio = computos.some(({ parametros }) => parametros['sinHistoriaDeSuAnio'] === true);
  return [
    ...avisosDeAniosAnteriores(entrada),
    ...avisosDeComisionDeLaVentana(entrada, ventanaNominalDeVacaciones(entrada)),
    ...(sinSuAnio ? [aviso('vacaciones_sin_historia_de_su_anio')] : []),
  ];
}

/**
 * Lo que el aguinaldo y el Bono 14 toman de la historia: desde el período en curso, o desde uno anterior que todavía se
 * debe, hasta la fecha de fin. `null` si el finiquito no incluye ninguno de los dos.
 */
function ventanaDeLasAnuales(entrada: EntradaDeFiniquito, computos: readonly ComputoDeFiniquito[]) {
  const enCurso = entrada.prestaciones.flatMap((prestacion) =>
    prestacion === 'vacaciones' ? [] : [inicioDelPeriodoDeLaPrestacion(prestacion, entrada.fechaDeFin)],
  );
  if (enCurso.length === 0) return null;
  const debidos = computos.filter(({ monto }) => monto > 0).map(({ computoDesde }) => computoDesde);
  const [primero = entrada.fechaDeFin] = [...enCurso, ...debidos].sort();
  const desde = primero > entrada.antiguedadDesde ? primero : entrada.antiguedadDesde;
  return { desde, hasta: entrada.fechaDeFin };
}

/** Sin vacaciones en el finiquito, la historia de comisiones se revisa en lo que toman el aguinaldo y el Bono 14. */
function avisosDeComisionDeLasAnuales(entrada: EntradaDeFiniquito, computos: readonly ComputoDeFiniquito[]) {
  const ventana = ventanaDeLasAnuales(entrada, computos);
  return ventana === null ? [] : avisosDeComisionDeLaVentana(entrada, ventana);
}

function avisosDelFiniquito(entrada: EntradaDeFiniquito, computos: readonly ComputoDeFiniquito[]): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  const sinHistorial = faltaHistorial(entrada) && saldoQueCubre(entrada) === null;
  if (entrada.prestaciones.length > 0 && sinHistorial) avisos.push(aviso('sin_historial_completo'));
  const deComision = entrada.prestaciones.includes('vacaciones')
    ? avisosDeVacacionesDe(entrada, computos)
    : avisosDeComisionDeLasAnuales(entrada, computos);
  avisos.push(...deComision);
  avisos.push(...avisosDelAdelanto(computos), ...avisosDelMinimo(computos), ...avisosDeSuspension(computos));
  avisos.push(...avisosDeLosPeriodosAnteriores(entrada, computos), ...avisosDePagoMayorQueElPendiente(computos));
  return avisos;
}

/**
 * La liquidación de una relación que terminó (§23.4.3): aguinaldo y Bono 14 del período en curso y de los anteriores
 * con saldo, y las vacaciones proporcionales del año de servicio, cada una según las prestaciones que la empresa
 * incluye. Función pura; el recibo, las líneas y la persistencia los arma quien la llama.
 */
export function calcularFiniquito(entrada: EntradaDeFiniquito): ResultadoDeFiniquito {
  const incluye = (prestacion: ComputoDeFiniquito['prestacion']): boolean => entrada.prestaciones.includes(prestacion);
  const computos = [
    ...(incluye('aguinaldo') ? computosDeUnaPrestacionAnual('aguinaldo', entrada) : []),
    ...(incluye('bono_14') ? computosDeUnaPrestacionAnual('bono_14', entrada) : []),
    ...(incluye('vacaciones') ? [computoDeVacaciones(entrada, entrada.provisionado.vacaciones)] : []),
  ];
  return { computos, avisos: avisosDelFiniquito(entrada, computos) };
}
