import type { AsuetoDePlanilla } from '../asuetos-de-planilla.js';
import { cobraPorCalendario } from '../datos-de-puesto.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango } from './calendario-de-calculo.js';
import { ASUETO_DE_COMISION, esComision, sextaParte, SEPTIMO_DE_COMISION } from './comision.js';
import { esDescanso } from './condicion-de-la-fecha.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { estaDeGoce } from './dias-de-goce.js';
import { diasPorFecha } from './dias-por-fecha.js';
import { numeroDeTexto } from './dinero.js';
import type { NovedadDeCalculo } from './entrada.js';
import { aEntero, aTexto, CERO, entre, fraccion, menor, por, restar, sumar, type Fraccion } from './fraccion.js';
import { asuetoEnSuspension } from './incapacidad.js';
import { lineaDe, sumaDeLineas } from './lineas.js';
import type { LineaCalculada } from './salida.js';
import { pagaSextaParteEn } from './sexta-parte-de-comision.js';

const UNO = fraccion(1);

const parteDelAsueto = ({ medioDia }: AsuetoDePlanilla): Fraccion => (medioDia ? fraccion(1, 2) : UNO);

/** Lo que cada fecha falta: una ausencia de varios días corre desde la suya. */
function ausentes(novedades: readonly NovedadDeCalculo[]): Map<string, Fraccion> {
  const porFecha = new Map<string, Fraccion>();
  for (const { clase, fecha, cantidad } of novedades) {
    if (clase !== 'ausencia' || cantidad === null) continue;
    let resto = numeroDeTexto(cantidad);
    for (let dia = fecha; resto.num > 0n; dia = sumarDias(dia, 1)) {
      porFecha.set(dia, sumar(porFecha.get(dia) ?? CERO, menor(resto, UNO)));
      resto = restar(resto, menor(resto, UNO));
    }
  }
  return porFecha;
}

/**
 * Las fechas del período en que el asueto de la comisión se paga aparte: las de solo comisión y, si la empresa lo encendió,
 * también las de quien además tiene sueldo, jornal o destajo (PL-COM-c).
 */
function fechasConAsuetoDeComision({ entrada }: ContextoDeCalculo): string[] {
  const fechas: string[] = [];
  for (const { desde, hasta, condicion } of entrada.tramos) {
    if (condicion.tipoDePago !== 'comision' && !entrada.configuracion.asuetoDeComisionConSueldo) continue;
    for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) fechas.push(fecha);
  }
  return fechas.filter((fecha) => estaEnElRango(fecha, entrada.periodo));
}

/**
 * Los días que trabajó en el período. A quien cobra por calendario, los laborables en la relación menos asuetos y
 * ausencias; a jornal, destajo y mixto, los anotados (también los que ya tomó otra planilla), porque lo que no trabajaron
 * no se anota como ausencia. Las vacaciones no cuentan.
 */
function diasTrabajados(contexto: ContextoDeCalculo): Fraccion {
  const { asuetos, novedades, yaPagado, tramos } = contexto.entrada;
  const faltas = ausentes(novedades);
  const anotados = diasPorFecha([...yaPagado.novedades, ...novedades], tramos);
  return fechasConAsuetoDeComision(contexto)
    .filter((fecha) => !estaDeGoce(contexto, fecha))
    .reduce((total, fecha) => {
      const asueto = asuetos.find((otro) => otro.fecha === fecha);
      const libre = asueto ? parteDelAsueto(asueto) : CERO;
      if (!cobraPorCalendario(tramoDeLaFecha(tramos, fecha)!.condicion.tipoDePago)) {
        return sumar(total, menor(anotados.get(fecha)?.cuenta ?? CERO, restar(UNO, libre)));
      }
      if (esDescanso(fecha, contexto)) return total;
      return sumar(total, restar(UNO, menor(sumar(libre, faltas.get(fecha) ?? CERO), UNO)));
    }, CERO);
}

/** Los asuetos de esos días fuera de un goce (lo paga su planilla) y de una suspensión sin pago. */
function asuetosPorPagar(contexto: ContextoDeCalculo): AsuetoDePlanilla[] {
  const fechas = new Set(fechasConAsuetoDeComision(contexto));
  return contexto.entrada.asuetos.filter(
    ({ fecha }) =>
      fechas.has(fecha) &&
      !estaDeGoce(contexto, fecha) &&
      ['fuera', 'se_paga'].includes(asuetoEnSuspension(fecha, contexto)),
  );
}

/** Hay asueto por pagar y ningún día trabajado entre el cual sacarlo: no se paga y se avisa. */
export const asuetoSinDiasTrabajados = (contexto: ContextoDeCalculo): boolean =>
  asuetosPorPagar(contexto).length > 0 && diasTrabajados(contexto).num === 0n;

/** La sexta parte de los asuetos que no caen en descanso y cuya condición la paga, en una línea. */
function sextaDeLosAsuetos(asuetos: readonly LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  const enDiaDeTrabajo = ({ fechaDelAsueto }: LineaCalculada) =>
    !esDescanso(fechaDelAsueto!, contexto) &&
    pagaSextaParteEn(tramoDeLaFecha(contexto.entrada.tramos, fechaDelAsueto!), contexto);
  const base = sumaDeLineas(asuetos, enDiaDeTrabajo);
  if (sextaParte(base) <= 0) return [];
  const datos = { monto: sextaParte(base), origen: 'sistema', base, valor: '6' } as const;
  const fechaDelAsueto = asuetos.find(enDiaDeTrabajo)!.fechaDelAsueto;
  return [lineaDe(contexto.conceptoDeSistema(SEPTIMO_DE_COMISION), { ...datos, fechaDelAsueto })];
}

/**
 * El asueto de la comisión, aparte (siempre a quien cobra solo comisión; a los demás, si la empresa lo encendió): la comisión del período entre los días que trabajó en él (CT art. 129;
 * cuando se liquida por mes no hay semana anterior que promediar), medio en un medio asueto, más su sexta parte si no cae
 * en su descanso. Sin piso diario: el complemento al mínimo ya lo cubre.
 */
export function lineasDelAsuetoDeComision(
  contexto: ContextoDeCalculo,
  lineas: readonly LineaCalculada[],
): LineaCalculada[] {
  const comision = sumaDeLineas(lineas, esComision);
  const asuetos = asuetosPorPagar(contexto);
  const dias = diasTrabajados(contexto);
  if (comision <= 0 || asuetos.length === 0 || dias.num === 0n) return [];
  const deAsueto = asuetos.flatMap((asueto) => {
    const monto = aEntero(entre(por(fraccion(comision), parteDelAsueto(asueto)), dias));
    if (monto <= 0) return [];
    const datos = { monto, origen: 'sistema', base: comision, valor: aTexto(dias) } as const;
    return [lineaDe(contexto.conceptoDeSistema(ASUETO_DE_COMISION), { ...datos, fechaDelAsueto: asueto.fecha })];
  });
  return [...deAsueto, ...sextaDeLosAsuetos(deAsueto, contexto)];
}
