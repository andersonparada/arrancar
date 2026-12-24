import type { DescuentoDeCalculo } from './entrada.js';
import { esAlimentosVigentes } from './orden-de-embargos.js';
import type { FechasDeLaOrden, OrdenParaMedir } from './orden-para-medir.js';

/**
 * Todas las combinaciones de las fechas de recepción y de atrasos que la orden puede tener. Cada solicitud se autoriza
 * por separado, así que ninguna combinación se descarta (§43.5).
 */
export const fechasPosibles = (
  recepciones: readonly FechasDeLaOrden['fechaDeNotificacion'][],
  atrasos: readonly FechasDeLaOrden['alimentosAtrasadosDesde'][],
): FechasDeLaOrden[] =>
  recepciones.flatMap((fechaDeNotificacion) =>
    atrasos.map((alimentosAtrasadosDesde) => ({ fechaDeNotificacion, alimentosAtrasadosDesde })),
  );

/** Las clases en que la orden puede estar: `true`, alimentos con prioridad. */
function clasesDe({ descuento, pediria, otrasFechas }: OrdenParaMedir): boolean[] {
  const versiones = pediria === null ? [descuento] : [descuento, pediria];
  const posibles = versiones.flatMap((version) =>
    [version, ...otrasFechas.map((fechas) => ({ ...version, ...fechas }))].map(esAlimentosVigentes),
  );
  return [...new Set(posibles)];
}

/** La orden puesta en una clase: con o sin atrasos viejos, que es lo que la decide. */
const enLaClase = (descuento: DescuentoDeCalculo, alimentos: boolean): DescuentoDeCalculo =>
  esAlimentosVigentes(descuento) === alimentos
    ? descuento
    : { ...descuento, alimentosAtrasadosDesde: alimentos ? null : '0001-01-01' };

/** Cómo puede quedar una orden: con lo que pide hoy o lo que pediría, en cada una de sus clases. */
function formasDe(orden: OrdenParaMedir): DescuentoDeCalculo[] {
  const { descuento, pediria } = orden;
  const versiones = pediria === null ? [descuento] : [descuento, pediria];
  const clases = clasesDe(orden);
  return versiones.flatMap((version) => clases.map((alimentos) => enLaClase(version, alimentos)));
}

/** Con qué datos y en qué clase se mide cada orden, por su id. */
export type Supuesto = ReadonlyMap<string, DescuentoDeCalculo>;

/**
 * El tope de combinaciones que se miden. Crecen como potencias y el cálculo corre en el hilo que atiende a todas las
 * empresas: pasado el tope no se enumeran.
 */
export const MAXIMO_DE_SUPUESTOS = 64;

/**
 * Cada combinación de las formas de todas las órdenes; `null` si pasan del tope. Cada solicitud se autoriza por separado,
 * así que unas órdenes pueden cambiar y otras no (§43.5).
 */
export function supuestosPosibles(ordenes: readonly OrdenParaMedir[]): Supuesto[] | null {
  const formas = ordenes.map((orden) => ({ id: orden.descuento.id, posibles: formasDe(orden) }));
  if (formas.reduce((total, { posibles }) => total * posibles.length, 1) > MAXIMO_DE_SUPUESTOS) return null;
  return formas.reduce<Supuesto[]>(
    (supuestos, { id, posibles }) =>
      posibles.flatMap((forma) => supuestos.map((supuesto) => new Map(supuesto).set(id, forma))),
    [new Map()],
  );
}
