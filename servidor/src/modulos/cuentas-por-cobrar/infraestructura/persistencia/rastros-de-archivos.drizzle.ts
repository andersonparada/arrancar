import { eq } from 'drizzle-orm';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RastroDeArchivo, RastrosDeArchivos } from '../../aplicacion/puertos/puertos-de-castigos.js';

/** Lo que identifica un archivo de la empresa antes de reemplazarlo (RLS limita lo que se ve). */
export class RastrosDeArchivosDrizzle implements RastrosDeArchivos {
  async de(archivoId: string): Promise<RastroDeArchivo | null> {
    const [fila] = await transaccionEnCurso().select().from(archivos).where(eq(archivos.id, archivoId));
    if (!fila) return null;
    return {
      huella: fila.sha256Recibido ?? fila.sha256,
      nombre: fila.nombreOriginal,
      tipo: fila.tipoMime,
      tamanoBytes: fila.tamanoBytes,
      subidoEl: fila.creadoEn.toISOString(),
      subidoPor: fila.subidoPor,
    };
  }
}
