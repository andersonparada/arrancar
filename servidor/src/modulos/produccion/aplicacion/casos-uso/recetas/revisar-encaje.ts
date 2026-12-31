import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirSinCirculo } from '../../../dominio/circulo.js';
import { AlVenderNoDisponible, RecetaAlVenderDentroDeOtra } from '../../../dominio/errores.js';
import { articuloDe, type DatosDeVersion, type Receta } from '../../../dominio/receta.js';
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

/**
 * La versión que se va a publicar (o la que vuelve a regir al reactivar) no cierra un círculo ni deja algo hecho al
 * vender dentro de otra receta.
 * @throws RecetaCircular, RecetaAlVenderDentroDeOtra.
 */
export async function revisarEncaje(
  { repositorio }: Pick<Dependencias, 'repositorio'>,
  entrada: { receta: Receta; version: DatosDeVersion; desde: string },
): Promise<void> {
  const { receta, version, desde } = entrada;
  const ingredientes = version.renglones.flatMap((r) => r.articulos.map((a) => a.articuloId));
  exigirSinCirculo(articuloDe(receta), ingredientes, await repositorio.grafo(desde, receta.id));
  const dentro = (await repositorio.hechosAlVender(ingredientes)).length > 0;
  const esUsada = receta.seHace === 'al_vender' && (await repositorio.seUsaComoIngrediente(articuloDe(receta)));
  if (dentro || esUsada) throw new RecetaAlVenderDentroDeOtra();
}
