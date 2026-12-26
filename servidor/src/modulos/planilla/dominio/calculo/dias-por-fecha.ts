import { tramoDeLaFecha } from './contexto.js';
import { numeroDeTexto, parteDeTexto } from './dinero.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { CERO, entre, esMenor, fraccion, mayor, menor, restar, sumaDe, sumar, type Fraccion } from './fraccion.js';
import { horasDeLaJornada } from './tarifas.js';

/** El día de una persona en una fecha (PL-DIA §4.2). */
export interface DiaDeLaFecha {
  /** Lo trabajado, sin pasar de un día. */
  trabajada: Fraccion;
  /** El mayor entre lo trabajado y la parte que se debe porque la cortó la empresa: con ella se miden los derechos. */
  cuenta: Fraccion;
}

const UN_DIA = fraccion(1);

/** Las horas entre las de la jornada de la persona ese día. */
function parteDeLasHoras(novedad: NovedadDeCalculo, tramos: readonly TramoDeCalculo[]): Fraccion {
  const tramo = tramoDeLaFecha(tramos, novedad.fecha);
  return tramo === undefined ? CERO : entre(numeroDeTexto(novedad.cantidad ?? '0'), horasDeLaJornada(tramo.condicion));
}

/** La parte de día que aporta una novedad: las horas extra no suman, y una tarea sin parte cuenta el día entero. */
function aporteDe(novedad: NovedadDeCalculo, tramos: readonly TramoDeCalculo[]): Fraccion {
  if (novedad.clase === 'dias') return parteDeTexto(novedad.cantidad ?? '0');
  if (novedad.clase !== 'unidades' && novedad.clase !== 'horas_ordinarias') return CERO;
  if (novedad.parteDelDia) return parteDeTexto(novedad.parteDelDia);
  return novedad.clase === 'unidades' ? UN_DIA : parteDeLasHoras(novedad, tramos);
}

/** Por fecha, lo trabajado y lo que cuenta. */
export function diasPorFecha(
  novedades: readonly NovedadDeCalculo[],
  tramos: readonly TramoDeCalculo[],
): Map<string, DiaDeLaFecha> {
  const fechas = new Map<string, DiaDeLaFecha>();
  for (const novedad of novedades) {
    if (novedad.clase === 'ausencia' || novedad.clase === 'monto') continue;
    const antes = fechas.get(novedad.fecha) ?? { trabajada: CERO, cuenta: CERO };
    const trabajada = menor(UN_DIA, sumar(antes.trabajada, aporteDe(novedad, tramos)));
    const garantizada = parteDeTexto(novedad.parteGarantizada ?? '0');
    const cuenta = mayor(mayor(antes.cuenta, trabajada), menor(UN_DIA, garantizada));
    fechas.set(novedad.fecha, { trabajada, cuenta });
  }
  return fechas;
}

/**
 * Los días que cuentan y que todavía no se han contado, por fecha: lo de todas las novedades menos lo que ya contaron las
 * planillas aprobadas (una tarea olvidada en un día ya contado entero no lo vuelve a contar).
 */
export function diasNuevosPorFecha(
  novedades: { pendientes: readonly NovedadDeCalculo[]; yaTomadas: readonly NovedadDeCalculo[] },
  tramos: readonly TramoDeCalculo[],
): Map<string, Fraccion> {
  const antes = diasPorFecha(novedades.yaTomadas, tramos);
  const todas = diasPorFecha([...novedades.yaTomadas, ...novedades.pendientes], tramos);
  const nuevas = new Map<string, Fraccion>();
  for (const [fecha, { cuenta }] of todas) {
    const contado = antes.get(fecha)?.cuenta ?? CERO;
    if (esMenor(contado, cuenta)) nuevas.set(fecha, restar(cuenta, contado));
  }
  return nuevas;
}

/** Los días que cuentan de un jornalero: la suma de sus fechas. */
export function diasLaboradosDeJornalero(
  novedades: readonly NovedadDeCalculo[],
  tramos: readonly TramoDeCalculo[],
): Fraccion {
  return sumaDe([...diasPorFecha(novedades, tramos).values()].map(({ cuenta }) => cuenta));
}
