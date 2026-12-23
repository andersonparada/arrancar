import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-dias.js';
import { borradoresDelDia } from './revisiones-y-borradores-del-dia.tablas.js';

const b = borradoresDelDia;

const esDeLaLlave = ({ usuarioId, cuadrillaId, localidadId, fecha }: puertos.LlaveDeBorrador) =>
  and(eq(b.usuarioId, usuarioId), eq(b.cuadrillaId, cuadrillaId), eq(b.localidadId, localidadId), eq(b.fecha, fecha));

/** La seguridad de la tabla (RLS) deja ver y borrar solo lo del usuario de la transacción. */
export class RepositorioDeBorradoresDrizzle implements puertos.RepositorioDeBorradores {
  async buscar(llave: puertos.LlaveDeBorrador): Promise<puertos.Borrador | null> {
    const [fila] = await transaccionEnCurso()
      .select({ contenido: b.contenido, versionBase: b.versionBase, guardadoEn: b.actualizadoEn })
      .from(b)
      .where(esDeLaLlave(llave));
    return fila ?? null;
  }

  async guardar(
    llave: puertos.LlaveDeBorrador,
    datos: { contenido: unknown; versionBase: number | null },
  ): Promise<Date> {
    const guardadoEn = new Date();
    await transaccionEnCurso()
      .insert(b)
      .values({ ...llave, ...datos, actualizadoEn: guardadoEn })
      .onConflictDoUpdate({
        target: [b.empresaId, b.usuarioId, b.cuadrillaId, b.localidadId, b.fecha],
        set: { ...datos, actualizadoEn: guardadoEn, actualizadoPor: llave.usuarioId },
      });
    return guardadoEn;
  }

  async descartar(llave: puertos.LlaveDeBorrador): Promise<void> {
    await transaccionEnCurso().delete(b).where(esDeLaLlave(llave));
  }
}
