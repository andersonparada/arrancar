import { open, readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { OrigenDeCopias, Tramo } from '../aplicacion/puertos/origen-de-copias.js';
import { esCopiaCifrada, type CopiaCifrada } from '../dominio/copia-cifrada.js';
import { FalloDeSubida } from '../dominio/fallo-de-subida.js';

/** La carpeta donde `respaldo.sh` deja lo cifrado, marcada con `.destino-arrancar`. */
export class OrigenEnCarpeta implements OrigenDeCopias {
  constructor(private readonly carpeta: string) {}

  async listar(): Promise<CopiaCifrada[]> {
    await stat(join(this.carpeta, '.destino-arrancar')).catch(() => {
      throw new FalloDeSubida('origen', 'No está la carpeta de lo cifrado (falta su archivo .destino-arrancar).');
    });
    const nombres = [...(await this.nombresDe('')), ...(await this.nombresDe('mensuales/'))];
    const copias: CopiaCifrada[] = [];
    for (const ruta of nombres.filter(esCopiaCifrada)) {
      const datos = await stat(join(this.carpeta, ruta));
      copias.push({ ruta, bytes: datos.size, fecha: datos.mtime });
    }
    return copias;
  }

  private async nombresDe(subcarpeta: string): Promise<string[]> {
    const nombres = await readdir(join(this.carpeta, subcarpeta)).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    return nombres.map((nombre) => `${subcarpeta}${nombre}`);
  }

  async leer(ruta: string, { desde, longitud }: Tramo): Promise<Buffer> {
    const archivo = await open(join(this.carpeta, ruta));
    try {
      const datos = Buffer.alloc(longitud);
      const { bytesRead } = await archivo.read(datos, 0, longitud, desde);
      if (bytesRead !== longitud) throw new FalloDeSubida('origen', `${ruta} cambió mientras se subía.`);
      return datos;
    } finally {
      await archivo.close();
    }
  }

  async firmaDe(ruta: string): Promise<Buffer | null> {
    return readFile(join(this.carpeta, `${ruta}.firma`)).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
  }
}
