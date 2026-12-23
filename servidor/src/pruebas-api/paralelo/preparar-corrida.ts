import type { TestProject } from 'vitest/node';
import { prepararPaquete } from '../empaquetado/paquete.js';

/**
 * Una vez por corrida: deja listo el código empaquetado (`vitest.config.ts` dice en `PAQUETE_DE_LA_APLICACION` cuál toca) y
 * después las bases, que ya se migran con ese código.
 */
export async function setup(proyecto: TestProject): Promise<void> {
  await prepararPaquete(process.env.PAQUETE_DE_LA_APLICACION!);
  const { prepararBases } = await import('./preparar-bases-paralelas.js');
  await prepararBases(proyecto);
}
