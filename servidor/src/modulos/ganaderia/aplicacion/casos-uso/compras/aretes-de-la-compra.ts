import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import { normalizarArete } from '../../../dominio/identificacion-del-animal.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';

/**
 * Antes de dar de alta: dice qué aretes de la compra ya están en el hato y en qué renglón. Los de fincas que el
 * operador no ve los frena la base, sin poder señalar el renglón.
 * @throws RecursoDuplicado con un problema por renglón (`animales.<n>.arete`).
 */
export async function exigirAretesLibres(
  animales: Pick<RepositorioAnimales, 'buscarEnHatoPorArete'>,
  pedidos: readonly { arete: string | null }[],
): Promise<void> {
  const problemas: { campo: string; mensaje: string }[] = [];
  for (const [renglon, pedido] of pedidos.entries()) {
    const arete = normalizarArete(pedido.arete);
    if (arete === null || !(await animales.buscarEnHatoPorArete(arete))) continue;
    problemas.push({ campo: `animales.${renglon}.arete`, mensaje: `El arete ${arete} ya existe en el hato.` });
  }
  if (problemas.length) throw new RecursoDuplicado(problemas.map((p) => p.mensaje).join(' '), problemas);
}
