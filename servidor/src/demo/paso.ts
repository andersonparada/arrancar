import { FalloDeDemo } from './cliente.js';

/** Si el paso falla, el error dice de qué empresa y de qué paso es. */
export async function enPaso<T>(empresa: string, paso: string, trabajo: () => Promise<T>): Promise<T> {
  try {
    return await trabajo();
  } catch (error) {
    if (!(error instanceof FalloDeDemo)) throw error;
    throw new FalloDeDemo(`${empresa}, ${paso}: ${error.message}`);
  }
}
