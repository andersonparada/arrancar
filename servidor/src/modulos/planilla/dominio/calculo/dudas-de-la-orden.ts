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
export function clasesDe({ descuento, pediria, otrasFechas }: OrdenParaMedir): boolean[] {
  const versiones = pediria === null ? [descuento] : [descuento, pediria];
  const posibles = versiones.flatMap((version) =>
    [version, ...otrasFechas.map((fechas) => ({ ...version, ...fechas }))].map(esAlimentosVigentes),
  );
  return [...new Set(posibles)];
}

/** Con qué datos se mide cada orden, por su id. */
export type VersionesDeLasOrdenes = ReadonlyMap<string, DescuentoDeCalculo>;

/**
 * Cada combinación de lo que las órdenes piden hoy y de lo que pedirían. No basta comparar las cifras: lo que se retiene
 * depende también de lo que la orden alcanza, así que se mide con las dos y queda lo menos.
 */
export const versionesPosibles = (ordenes: readonly OrdenParaMedir[]): VersionesDeLasOrdenes[] =>
  ordenes.reduce<VersionesDeLasOrdenes[]>(
    (combinaciones, { descuento, pediria }) =>
      (pediria === null ? [descuento] : [descuento, pediria]).flatMap((version) =>
        combinaciones.map((combinacion) => new Map(combinacion).set(descuento.id, version)),
      ),
    [new Map()],
  );
