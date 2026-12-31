import { esComision, sextaParte, SEPTIMO_DE_COMISION, tieneSueldoPorMesOQuincena } from './comision.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import type { TramoDeCalculo } from './entrada.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';

/** El tramo de la comisión: el de la fecha de su novedad; la que sale de la condición, el último. */
export function tramoDeLaComision(linea: LineaCalculada, { entrada }: ContextoDeCalculo): TramoDeCalculo | undefined {
  const fecha = entrada.novedades.find(({ id }) => id === linea.novedadId)?.fecha;
  return fecha === undefined ? entrada.tramos.at(-1) : tramoDeLaFecha(entrada.tramos, fecha);
}

/**
 * ¿Esta comisión paga aparte el día de descanso? Siempre quien cobra solo comisión, jornal, destajo, mixto o sueldo por
 * semana; con sueldo por mes o quincena, mientras la empresa no lo apague (CT arts. 126 y 127; PL-COM).
 */
export function pagaSextaParte(linea: LineaCalculada, contexto: ContextoDeCalculo): boolean {
  return pagaSextaParteEn(tramoDeLaComision(linea, contexto), contexto);
}

/** La misma regla para el tramo de una fecha, la de la comisión o la de su asueto. */
export function pagaSextaParteEn(tramo: TramoDeCalculo | undefined, contexto: ContextoDeCalculo): boolean {
  if (tramo === undefined) return false;
  return contexto.entrada.configuracion.comisionConSueldo || !tieneSueldoPorMesOQuincena(tramo.condicion);
}

/** Una línea de la sexta parte por cada comisión, en su propia línea, sin tope y sin días de bonificación. */
export function lineasDeLaSextaParte(contexto: ContextoDeCalculo, lineas: readonly LineaCalculada[]): LineaCalculada[] {
  return lineas
    .filter((linea) => esComision(linea) && pagaSextaParte(linea, contexto))
    .flatMap((comision) => {
      const monto = sextaParte(comision.monto);
      if (monto <= 0) return [];
      const datos = { monto, origen: 'sistema', base: comision.monto, valor: '6' } as const;
      return [lineaDe(contexto.conceptoDeSistema(SEPTIMO_DE_COMISION), datos)];
    });
}
