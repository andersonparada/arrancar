import { asuetoSinDiasTrabajados } from './asueto-de-comision.js';
import { estaEnElRango } from './calendario-de-calculo.js';
import { esComision } from './comision.js';
import type { ContextoDeCalculo } from './contexto.js';
import { completaElMinimoDeComision, minimoDeUnDiaDeComision } from './minimo-de-comision.js';
import { diasDeLosTramos } from './dias.js';
import { pagaSextaParte } from './sexta-parte-de-comision.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

const conSalario = ({ entrada }: ContextoDeCalculo): boolean =>
  entrada.tramos.some(({ condicion }) => condicion.tipoDePago !== 'comision');

/**
 * Sin encenderlo la empresa, el asueto de la comisión solo se paga a quien cobra solo comisión; a los demás se les avisa.
 * Encendido, se avisa si no hay ningún día trabajado entre el cual sacarlo.
 */
function asuetoSinPagar(contexto: ContextoDeCalculo, hayComision: boolean): AvisoDeRecibo[] {
  const { asuetos, periodo, configuracion } = contexto.entrada;
  const sinPago =
    conSalario(contexto) && (!configuracion.asuetoDeComisionConSueldo || asuetoSinDiasTrabajados(contexto));
  const hayAsueto = asuetos.some(({ fecha }) => estaEnElRango(fecha, periodo));
  return hayComision && sinPago && hayAsueto ? [aviso('comision_sin_asueto')] : [];
}

/**
 * La cuenta del asueto usa los días y asuetos de esta planilla: con una más corta que un mes, o una comisión ganada en
 * otro mes, puede pagar de más o de menos, haya o no asueto en ella (PL-COM-c).
 */
function comisionDeOtroPeriodo(contexto: ContextoDeCalculo, hayComision: boolean): AvisoDeRecibo[] {
  const { periodicidad, periodo, novedades, configuracion } = contexto.entrada;
  if (!hayComision || !configuracion.asuetoDeComisionConSueldo || !conSalario(contexto)) return [];
  const mes = periodo.hasta.slice(0, 7);
  const deOtroMes = novedades.some(({ ganadaEn }) => Boolean(ganadaEn) && ganadaEn !== mes);
  return periodicidad !== 'mensual' || deOtroMes ? [aviso('comision_asueto_por_periodo')] : [];
}

/** Quien cobra solo comisión y no se puede completar al mínimo porque no hay cifra: no se adivina. */
function sinCifraDelMinimo(contexto: ContextoDeCalculo): AvisoDeRecibo[] {
  const completa = completaElMinimoDeComision(contexto, diasDeLosTramos(contexto));
  return completa && minimoDeUnDiaDeComision(contexto) === null ? [aviso('comision_sin_minimo')] : [];
}

/**
 * Lo que hay que decir de las comisiones del recibo (PL-COM), sin cifras: que no paga el descanso o el asueto, y que
 * cambia la renta del año para la retención del ISR.
 */
export function avisosDeComision(contexto: ContextoDeCalculo, lineas: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const comisiones = lineas.filter(esComision);
  const sinDescanso = comisiones.some((linea) => !pagaSextaParte(linea, contexto));
  return [
    ...(sinDescanso ? [aviso('comision_sin_descanso')] : []),
    ...asuetoSinPagar(contexto, comisiones.length > 0),
    ...comisionDeOtroPeriodo(contexto, comisiones.length > 0),
    ...(comisiones.length > 0 ? [aviso('comision_cambia_isr')] : []),
    ...sinCifraDelMinimo(contexto),
  ];
}
