import { rename, writeFile } from 'node:fs/promises';

/** Con cambio de nombre: quien lo lee nunca ve un archivo a medias. Lo puede leer otro usuario; no lleva secretos. */
export async function escribirDeUnaVez(ruta: string, contenido: string): Promise<void> {
  await writeFile(`${ruta}.nuevo`, contenido, { mode: 0o644 });
  await rename(`${ruta}.nuevo`, ruta);
}
