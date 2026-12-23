import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import { enDiezmilesimas, precioQueRige, type DestinoDelPrecio } from '../../../dominio/reglas-de-precio.js';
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

/** El precio que regía para esa finca; en una forma sin ninguno, el mayor de las que sustituye. */
export async function precioDeReferencia(
  dependencias: DependenciasDePrecios,
  forma: FormaDeLabor,
  destino: DestinoDelPrecio,
): Promise<string | null> {
  const { precios } = dependencias;
  const propios = await precios.vigentes([forma.id.valor]);
  if (propios.length > 0) return precioQueRige(propios, destino)?.precio ?? null;
  const otras = await sustituidas(dependencias, forma);
  const deOtras = await precios.vigentes(otras);
  return otras
    .map((formaDeLaborId) => precioQueRige(deOtras, { ...destino, formaDeLaborId })?.precio ?? null)
    .reduce<string | null>(
      (mayor, precio) =>
        precio !== null && (mayor === null || enDiezmilesimas(precio) > enDiezmilesimas(mayor)) ? precio : mayor,
      null,
    );
}
