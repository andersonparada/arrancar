import { createWriteStream } from 'node:fs';
import { mkdir, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { CarpetaDeDescargas } from '../aplicacion/casos-uso/descargar-copia.js';
import { FalloDeSubida } from '../dominio/fallo-de-subida.js';

const tamanoDe = (ruta: string): Promise<number> =>
  stat(ruta).then(
    (datos) => datos.size,
    () => 0,
  );

export class DescargasEnCarpeta implements CarpetaDeDescargas {
  constructor(private readonly carpeta: string) {}

  private aMedias(nombre: string): string {
    return join(this.carpeta, `${nombre}.a-medias`);
  }

  bytesAMedias(nombre: string): Promise<number> {
    return tamanoDe(this.aMedias(nombre));
  }

  async agregar(nombre: string, contenido: AsyncIterable<Uint8Array>): Promise<void> {
    await mkdir(this.carpeta, { recursive: true });
    try {
      await pipeline(contenido, createWriteStream(this.aMedias(nombre), { flags: 'a', mode: 0o600 }));
    } catch (error) {
      throw new FalloDeSubida('red', `Se cortó la descarga (${(error as Error).message}); repita la orden y sigue.`);
    }
  }

  async terminar(nombre: string, bytes: number): Promise<string> {
    if ((await this.bytesAMedias(nombre)) !== bytes) {
      throw new FalloDeSubida('comprobacion', `${nombre} no quedó completo; bórrelo y repita la orden.`);
    }
    await rename(this.aMedias(nombre), join(this.carpeta, nombre));
    return join(this.carpeta, nombre);
  }
}
