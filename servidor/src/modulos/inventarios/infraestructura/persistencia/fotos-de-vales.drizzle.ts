import { eq, sql } from 'drizzle-orm';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FotoDelVale } from '../../aplicacion/puertos/entradas-por-facturar.js';
import { documentos } from './documentos.tablas.js';
import { fotosReemplazadasDeVales } from './por-facturar.tablas.js';

/** La foto vigente de un vale, las reemplazadas y el aviso de la misma foto en otro. */
export class FotosDeValesDrizzle {
  async de(documentoId: string): Promise<FotoDelVale | null> {
    const [fila] = await transaccionEnCurso()
      .select({ archivoId: archivos.id, subidaPor: archivos.subidoPor })
      .from(documentos)
      .innerJoin(archivos, eq(archivos.id, documentos.archivoDelValeId))
      .where(eq(documentos.id, documentoId));
    return fila ?? null;
  }

  async poner(
    documentoId: string,
    { archivoId, reemplazada }: { archivoId: string; reemplazada: { archivoId: string; motivo: string } | null },
  ): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.update(documentos).set({ archivoDelValeId: archivoId }).where(eq(documentos.id, documentoId));
    if (!reemplazada) return;
    await transaccion
      .insert(fotosReemplazadasDeVales)
      .values({ ...reemplazada, documentoId, empresaId: deLaTransaccion.empresa() });
  }

  /** Compara lo que llegó (`sha256_recibido`) con las demás fotos de vales de la empresa, sin decir de cuál es. */
  async repetida(archivoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute(
      sql`select 1 from core.archivos a join core.archivos otra
        on otra.sha256_recibido = a.sha256_recibido and otra.id <> a.id and otra.recurso_dueno = a.recurso_dueno
        where a.id = ${archivoId}::uuid limit 1`,
    );
    return rows.length > 0;
  }
}
