import type { TestProject } from 'vitest/node';
import { prepararPaquete } from '../empaquetado/paquete.js';

/**
 * Una vez por corrida: deja listo el código empaquetado (`vitest.config.ts` dice en `PAQUETE_DE_LA_APLICACION` cuál toca) y
 * después las bases, que ya se migran con ese código.
 */
export async function setup(proyecto: TestProject): Promise<void> {
  try {
    await prepararPaquete(process.env.PAQUETE_DE_LA_APLICACION!);
    const { prepararBases } = await import('./preparar-bases-paralelas.js');
    await prepararBases(proyecto);
  } catch (error) {
    // Vitest diría primero «No test files found» con la lista de todas las pruebas, y la causa al final.
    console.error('No se pudieron preparar las pruebas (no corrió ninguna):', error);
    process.exit(1);
  }
}
