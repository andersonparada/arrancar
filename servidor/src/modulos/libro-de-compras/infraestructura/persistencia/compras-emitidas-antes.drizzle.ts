import { and, count, eq, lt } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ComprasEmitidasAntes } from '../../aplicacion/puertos/puertos-de-fecha-de-inicio.js';
import { documentos } from './documentos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): solo cuenta los documentos de la empresa de la transacción. */
export class ComprasEmitidasAntesDrizzle implements ComprasEmitidasAntes {
  async contarEmitidasAntesDe(fecha: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: count() })
      .from(documentos)
      .where(and(eq(documentos.estado, 'vigente'), lt(documentos.fechaEmision, fecha)));
    return fila?.cantidad ?? 0;
  }
}
