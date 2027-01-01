import { estaEnElRango } from './calendario-de-calculo.js';
import { esComision } from './comision.js';
import type { ContextoDeCalculo } from './contexto.js';
import { comisionesPropias, cuentaDelAsuetoDeComision } from './cuenta-del-asueto-de-comision.js';
import { completaElMinimoDeComision, minimoDeUnDiaDeComision } from './minimo-de-comision.js';
import { diasDeLosTramos } from './dias.js';
import { cubre, yaSePuedePagar } from './periodo-ganado.js';
import { avisosDeSemanaAnterior } from './semana-anterior-al-asueto.js';
import { pagaSextaParte } from './sexta-parte-de-comision.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

const conSalario = ({ entrada }: ContextoDeCalculo): boolean =>
  entrada.tramos.some(({ condicion }) => condicion.tipoDePago !== 'comision');

/**
 * Sin encenderlo la empresa, el asueto de la comisión solo se paga a quien cobra solo comisión; a los demás se les avisa
 * si hay un asueto en esta planilla o en los días en que se ganó la comisión.
 */
function asuetoSinPagar(contexto: ContextoDeCalculo, comisiones: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const { asuetos, periodo, configuracion, trabajador, historiaDeComisiones } = contexto.entrada;
  if (comisiones.length === 0 || !conSalario(contexto) || configuracion.asuetoDeComisionConSueldo) return [];
  const ganados = comisionesPropias(contexto, comisiones);
  const hayAsueto =
    asuetos.some(({ fecha }) => estaEnElRango(fecha, periodo)) ||
    (historiaDeComisiones?.asuetos ?? asuetos).some(
      ({ fecha }) =>
        yaSePuedePagar(fecha, periodo, historiaDeComisiones?.periodosAprobados) &&
        ganados.some((comision) => cubre(comision.periodo, fecha, trabajador.inicioDeLaRelacion)),
    );
  return hayAsueto ? [aviso('comision_sin_asueto')] : [];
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
    ...asuetoSinPagar(contexto, comisiones),
    ...cuentaDelAsuetoDeComision(contexto, comisionesPropias(contexto, lineas)).avisos,
    ...avisosDeSemanaAnterior(contexto, comisionesPropias(contexto, lineas)),
    ...(comisiones.length > 0 ? [aviso('comision_cambia_isr')] : []),
    ...sinCifraDelMinimo(contexto),
  ];
}
