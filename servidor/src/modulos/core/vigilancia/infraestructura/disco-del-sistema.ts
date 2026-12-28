import { statfs } from 'node:fs/promises';
import type { MedidorDeDisco } from '../aplicacion/puertos/medidores.js';
import type { OcupacionDelDisco } from '../dominio/avisos-del-servidor.js';

/**
 * El disco donde está `ruta` (en producción, el de los volúmenes de Docker: base y archivos). El porcentaje se calcula
 * como `df`: lo reservado para `root` no cuenta como libre.
 */
export class DiscoDelSistema implements MedidorDeDisco {
  constructor(private readonly ruta: string) {}

  async medir(): Promise<OcupacionDelDisco | null> {
    try {
      const { blocks, bfree, bavail, bsize } = await statfs(this.ruta);
      const usados = blocks - bfree;
      return { porcentaje: Math.ceil((usados * 100) / (usados + bavail)), bytesLibres: bavail * bsize };
    } catch {
      return null;
    }
  }
}
