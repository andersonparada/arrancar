import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { PreciosQueSeMiden } from '../../../dominio/lineas-de-precio.js';
import { RelatoDePrecios } from '../../../dominio/relato-de-precios.js';
import { textoNormalizado } from '../../../dominio/texto-normalizado.js';
import type { VistaDeLabores } from '../../dto/labor.dto.js';
import type { DependenciasDePrecios } from './dependencias-de-precios.js';

/** Las otras formas inactivas de la misma labor, forma y unidad: poner una nueva más barata también es rebajar. */
async function sustituidas({ labores }: DependenciasDePrecios, forma: FormaDeLabor): Promise<string[]> {
  const propia = forma.instantanea();
  const unidad = textoNormalizado(propia.unidad ?? '');
  return (await labores.formasDe(propia.laborId))
    .map((otra) => otra.instantanea())
    .filter((otra) => !otra.activo && otra.forma === propia.forma)
    .filter((otra) => textoNormalizado(otra.unidad ?? '') === unidad)
    .map((otra) => otra.id.valor);
}

/** Los precios contra los que se mide uno de esa forma. */
export async function preciosQueSeMiden(
  dependencias: DependenciasDePrecios,
  forma: FormaDeLabor,
  hoy: string,
): Promise<PreciosQueSeMiden> {
  const { precios } = dependencias;
  return {
    hoy,
    propios: await precios.vigentes([forma.id.valor]),
    sustituidos: await precios.vigentes(await sustituidas(dependencias, forma)),
  };
}

/** Cómo se le cuentan los precios a quien pregunta: según sus fincas y su permiso de ver montos. */
export async function relatoDePrecios(
  { localidades }: DependenciasDePrecios,
  { verPrecios }: VistaDeLabores,
): Promise<RelatoDePrecios> {
  const fincas = new Map((await localidades.visibles()).map((finca) => [finca.id, finca.nombre]));
  return new RelatoDePrecios(fincas, verPrecios);
}
