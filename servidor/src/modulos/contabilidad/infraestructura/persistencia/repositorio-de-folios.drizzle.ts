import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FoliosDelLibro, RepositorioDeFolios } from '../../aplicacion/puertos/puertos-de-impresion.js';
import type { Libro } from '../../dominio/impresion/libros.js';
import { folios } from './folios.tablas.js';

type Fila = typeof folios.$inferSelect;

function aFolios(fila: Fila): FoliosDelLibro {
  const { resolucionDeHabilitacion, folioHabilitadoDesde, folioHabilitadoHasta } = fila;
  const habilitada =
    resolucionDeHabilitacion !== null && folioHabilitadoDesde !== null && folioHabilitadoHasta !== null;
  return {
    libro: fila.libro,
    ultimoFolio: fila.ultimoFolio,
    habilitacion: habilitada
      ? { resolucion: resolucionDeHabilitacion, folioDesde: folioHabilitadoDesde, folioHasta: folioHabilitadoHasta }
      : null,
  };
}

/** La tabla tiene seguridad por empresa (RLS): solo se ven y se escriben los folios de la empresa activa. */
export class RepositorioDeFoliosDrizzle implements RepositorioDeFolios {
  async bloquear(empresaId: string, libro: Libro): Promise<FoliosDelLibro> {
    const transaccion = transaccionEnCurso();
    await transaccion.insert(folios).values({ empresaId, libro }).onConflictDoNothing();
    const [fila] = await transaccion
      .select()
      .from(folios)
      .where(and(eq(folios.empresaId, empresaId), eq(folios.libro, libro)))
      .for('update');
    return aFolios(fila!);
  }

  async listar(): Promise<FoliosDelLibro[]> {
    return (await transaccionEnCurso().select().from(folios)).map(aFolios);
  }

  async guardar(empresaId: string, datos: FoliosDelLibro): Promise<void> {
    const { habilitacion } = datos;
    await transaccionEnCurso()
      .update(folios)
      .set({
        ultimoFolio: datos.ultimoFolio,
        resolucionDeHabilitacion: habilitacion?.resolucion ?? null,
        folioHabilitadoDesde: habilitacion?.folioDesde ?? null,
        folioHabilitadoHasta: habilitacion?.folioHasta ?? null,
      })
      .where(and(eq(folios.empresaId, empresaId), eq(folios.libro, datos.libro)));
  }
}
