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

function elMayor(precios: readonly (string | null)[]): string | null {
  return precios.reduce<string | null>((mayor, precio) => {
    if (precio === null) return mayor;
    return mayor === null || enDiezmilesimas(precio) > enDiezmilesimas(mayor) ? precio : mayor;
  }, null);
}

/** El mayor de los que rigen para ese destino; el general se mide también contra los de cada finca (§5.3). */
function mayorQueRige(precios: readonly PrecioVigente[], destino: DestinoDelPrecio): string | null {
  const formas = [...new Set(precios.map((p) => p.formaDeLaborId))];
  const fincas = destino.localidadId === null ? precios.map((p) => p.localidadId) : [destino.localidadId];
  return elMayor(
    formas.flatMap((formaDeLaborId) =>
      [...new Set(fincas)].map(
        (localidadId) => precioQueRige(precios, { ...destino, formaDeLaborId, localidadId })?.precio ?? null,
      ),
    ),
  );
}

/**
 * Los generales que empiezan después y que un precio de finca le taparía, hasta el siguiente propio de esa finca. Si ya
 * tiene uno propio que rige, esos generales no eran para ella.
 */
function generalesQueTaparia(precios: readonly PrecioVigente[], destino: DestinoDelPrecio): string[] {
  const { localidadId, fecha } = destino;
  if (localidadId === null || precioQueRige(precios, destino)?.localidadId === localidadId) return [];
  const despues = precios.filter((p) => p.vigenteDesde > fecha);
  const siguientesPropios = despues.filter((p) => p.localidadId === localidadId).map((p) => p.vigenteDesde);
  const hasta = siguientesPropios.sort()[0];
  return despues
    .filter((p) => p.localidadId === null && (hasta === undefined || p.vigenteDesde < hasta))
    .map((p) => p.precio);
}

/**
 * El mayor entre lo que este precio deja sin efecto: el de esta forma que rige en su fecha (si no hay ninguno, el mayor
 * de las formas que sustituye) y, si es de finca, los generales que le taparía. A las sustituidas se las mira desde hoy:
 * un precio puesto hacia atrás también rige hoy.
 */
export async function precioDeReferencia(
  dependencias: DependenciasDePrecios,
  forma: FormaDeLabor,
  { destino, hoy }: { destino: DestinoDelPrecio; hoy: string },
): Promise<string | null> {
  const { precios } = dependencias;
  const propios = await precios.vigentes([forma.id.valor]);
  const tapados = generalesQueTaparia(propios, destino);
  const rige = precioQueRige(propios, destino);
  if (rige) return elMayor([rige.precio, ...tapados]);
  const deOtras = await precios.vigentes(await sustituidas(dependencias, forma));
  const desdeHoy = { ...destino, fecha: destino.fecha > hoy ? destino.fecha : hoy };
  return elMayor([mayorQueRige(deOtras, desdeHoy), ...tapados]);
}
