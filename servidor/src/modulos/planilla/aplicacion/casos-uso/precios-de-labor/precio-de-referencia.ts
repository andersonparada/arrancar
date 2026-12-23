import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import {
  enDiezmilesimas,
  precioQueRige,
  type DestinoDelPrecio,
  type PrecioVigente,
} from '../../../dominio/reglas-de-precio.js';
import type { DependenciasDePrecios } from './dependencias-de-precios.js';

/** Las otras formas inactivas de la misma labor, forma y unidad: poner una nueva más barata también es rebajar. */
async function sustituidas({ labores }: DependenciasDePrecios, forma: FormaDeLabor): Promise<string[]> {
  const propia = forma.instantanea();
  const unidad = propia.unidad?.toLocaleLowerCase() ?? null;
  return (await labores.formasDe(propia.laborId))
    .map((otra) => otra.instantanea())
    .filter((otra) => !otra.activo && otra.forma === propia.forma)
    .filter((otra) => (otra.unidad?.toLocaleLowerCase() ?? null) === unidad)
    .map((otra) => otra.id.valor);
}

/** El mayor de los que rigen para ese destino; el general se mide también contra los de cada finca (§5.3). */
function mayorQueRige(precios: readonly PrecioVigente[], destino: DestinoDelPrecio): string | null {
  const formas = [...new Set(precios.map((p) => p.formaDeLaborId))];
  const fincas = destino.localidadId === null ? precios.map((p) => p.localidadId) : [destino.localidadId];
  return formas
    .flatMap((formaDeLaborId) =>
      [...new Set(fincas)].map((localidadId) => precioQueRige(precios, { ...destino, formaDeLaborId, localidadId })),
    )
    .reduce<string | null>((mayor, rige) => {
      if (rige === null) return mayor;
      return mayor === null || enDiezmilesimas(rige.precio) > enDiezmilesimas(mayor) ? rige.precio : mayor;
    }, null);
}

/**
 * El precio propio que rige para esa finca y fecha; si no hay ninguno, el mayor de las formas que sustituye. A las
 * sustituidas se las mira desde hoy: un precio puesto hacia atrás también rige hoy.
 */
export async function precioDeReferencia(
  dependencias: DependenciasDePrecios,
  forma: FormaDeLabor,
  { destino, hoy }: { destino: DestinoDelPrecio; hoy: string },
): Promise<string | null> {
  const { precios } = dependencias;
  const propio = precioQueRige(await precios.vigentes([forma.id.valor]), destino);
  if (propio) return propio.precio;
  const deOtras = await precios.vigentes(await sustituidas(dependencias, forma));
  return mayorQueRige(deOtras, { ...destino, fecha: destino.fecha > hoy ? destino.fecha : hoy });
}
