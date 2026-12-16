import { estaEnElRango } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { NovedadDeCalculo } from './entrada.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';
import { valuarNovedad, type NovedadValuada } from './valuacion.js';

/** Las novedades valuadas (sin las ausencias), en el orden en que llegaron. */
export function valuarNovedades(novedades: readonly NovedadDeCalculo[], contexto: ContextoDeCalculo): NovedadValuada[] {
  return novedades.flatMap((novedad) => valuarNovedad(novedad, contexto) ?? []);
}

/** Las novedades del período que caen dentro de la relación; las de fuera no se pagan (el aviso lo da el motor). */
export function novedadesPagables(contexto: ContextoDeCalculo): NovedadDeCalculo[] {
  const { novedades, tramos } = contexto.entrada;
  return novedades.filter((novedad) => tramos.some((tramo) => estaEnElRango(novedad.fecha, tramo)));
}

/** Una línea por novedad pagada: días, horas, unidades o monto, con la tarifa del tramo de su fecha. */
export function lineasDeNovedades(contexto: ContextoDeCalculo): LineaCalculada[] {
  return valuarNovedades(novedadesPagables(contexto), contexto).map(({ novedad, concepto, monto, cantidad, valor }) =>
    lineaDe(concepto, {
      monto,
      origen: 'novedad',
      cantidad,
      valor,
      novedadId: novedad.id,
      periodoDePrestacion: novedad.periodoDePrestacion,
    }),
  );
}
