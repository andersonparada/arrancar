import { createServer } from 'node:net';
import { BarreraDeDemo } from './entorno.js';

/** @throws BarreraDeDemo si otro programa ya escucha en el puerto. */
export async function exigirPuertoLibre(puerto: number): Promise<void> {
  const servidor = createServer();
  await new Promise<void>((listo, falla) => {
    servidor.once('error', falla);
    servidor.listen(puerto, '127.0.0.1', listo);
  }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EADDRINUSE') throw error;
    throw new BarreraDeDemo(`El puerto ${puerto} está ocupado: cierre la otra demo abierta y repita.`);
  });
  await new Promise((listo) => servidor.close(listo));
}
