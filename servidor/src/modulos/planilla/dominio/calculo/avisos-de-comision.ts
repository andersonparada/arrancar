import { estaEnElRango } from './calendario-de-calculo.js';
import { esComision } from './comision.js';
import type { ContextoDeCalculo } from './contexto.js';
import { completaElMinimoDeComision, minimoDeUnDiaDeComision } from './minimo-de-comision.js';
import { diasDeLosTramos } from './dias.js';
import { pagaSextaParte } from './sexta-parte-de-comision.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

/** Sin encenderlo la empresa, el asueto de la comisión solo se paga a quien cobra solo comisión; a los demás se les avisa. */
function asuetoSinPagar({ entrada }: ContextoDeCalculo, hayComision: boolean): AvisoDeRecibo[] {
  const conSalario = entrada.tramos.some(({ condicion }) => condicion.tipoDePago !== 'comision');
  const sinPago = conSalario && !entrada.configuracion.asuetoDeComisionConSueldo;
  const hayAsueto = entrada.asuetos.some(({ fecha }) => estaEnElRango(fecha, entrada.periodo));
  return hayComision && sinPago && hayAsueto ? [aviso('comision_sin_asueto')] : [];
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
    ...(comisiones.length > 0 ? [aviso('comision_cambia_isr')] : []),
    ...sinCifraDelMinimo(contexto),
  ];
}
