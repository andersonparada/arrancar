import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos as documentosDelLibro } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import type { DatosDelLibro } from '../../aplicacion/puertos/puertos-de-documentos.js';

/**
 * Lee de Libro de ventas lo que no viaja en la orden `recibir_documento` y nunca cambia (el documento no se edita). La
 * fila ya existe: Libro de ventas la guarda antes de mandar la orden, en la misma transacción.
 */
export class DatosDelLibroDrizzle implements DatosDelLibro {
  async serieYNumero(documentoId: string): Promise<{ serie: string | null; numero: string }> {
    const [fila] = await transaccionEnCurso()
      .select({ serie: documentosDelLibro.serie, numero: documentosDelLibro.numero })
      .from(documentosDelLibro)
      .where(eq(documentosDelLibro.id, documentoId));
    if (!fila) throw new Error(`El documento ${documentoId} de Libro de ventas no existe.`);
    return fila;
  }
}
