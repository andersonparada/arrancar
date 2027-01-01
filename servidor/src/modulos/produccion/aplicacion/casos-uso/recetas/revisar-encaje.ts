import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirSinCirculo } from '../../../dominio/circulo.js';
import {
  AlVenderNoDisponible,
  ProductoDeOtraRecetaPorLote,
  ProductoHechoAlVender,
  RecetaAlVenderDentroDeOtra,
} from '../../../dominio/errores.js';
import { articuloDe, articulosProducidos, type DatosDeVersion, type Receta } from '../../../dominio/receta.js';
import type { DependenciasDeRecetas } from './dependencias-de-recetas.js';

type Dependencias = Pick<DependenciasDeRecetas, 'repositorio' | 'ventas'>;

/** Lo que se hace al vender solo se ofrece cuando la cuenta vende. */
export async function exigirSePuedeHacerAsi(
  { ventas }: Pick<Dependencias, 'ventas'>,
  operador: Operador,
  { seHace }: Pick<Receta, 'seHace'>,
): Promise<void> {
  if (seHace === 'al_vender' && !(await ventas.estaActivo(operador))) throw new AlVenderNoDisponible();
}

/** Algo no puede hacerse al vender y, a la vez, salir de una receta de varios productos ni entrar en otra. */
async function exigirSinCruceAlVender(
  repositorio: Dependencias['repositorio'],
  receta: Receta,
  { productos, ingredientes }: { productos: string[]; ingredientes: string[] },
): Promise<void> {
  if ((await repositorio.hechosAlVender(ingredientes)).length > 0) throw new RecetaAlVenderDentroDeOtra();
  if (receta.rinde === 'varios') {
    if ((await repositorio.hechosAlVender(productos)).length > 0) throw new ProductoHechoAlVender();
    return;
  }
  if (receta.seHace !== 'al_vender') return;
  const articuloId = articuloDe(receta);
  if (await repositorio.seUsaComoIngrediente(articuloId)) throw new RecetaAlVenderDentroDeOtra();
  if (await repositorio.saleDeUnaDeVarios(articuloId)) throw new ProductoDeOtraRecetaPorLote();
}

/**
 * La versión que se va a publicar (o la que vuelve a regir al reactivar) no cierra un círculo ni mezcla lo que se hace
 * al vender con lo demás.
 * @throws RecetaCircular, RecetaAlVenderDentroDeOtra, ProductoHechoAlVender, ProductoDeOtraRecetaPorLote.
 */
export async function revisarEncaje(
  { repositorio }: Pick<Dependencias, 'repositorio'>,
  entrada: { receta: Receta; version: DatosDeVersion; desde: string },
): Promise<void> {
  const { receta, version, desde } = entrada;
  const ingredientes = version.renglones.flatMap((r) => r.articulos.map((a) => a.articuloId));
  const productos = articulosProducidos(receta, version);
  const grafo = await repositorio.grafo(desde, receta.id);
  for (const productoId of productos) exigirSinCirculo(productoId, ingredientes, grafo);
  await exigirSinCruceAlVender(repositorio, receta, { productos, ingredientes });
}
