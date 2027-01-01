import { and, eq, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import { regularizacionVentas, regularizaciones } from './regularizaciones.tablas.js';

/** «A-123»: la factura del libro ligada con la venta; nulo si no tiene. */
export async function facturaQueCubre(ventaId: string): Promise<string | null> {
  const [fila] = await transaccionEnCurso()
    .select({ serie: documentos.serie, numero: documentos.numero })
    .from(regularizacionVentas)
    .innerJoin(regularizaciones, eq(regularizaciones.id, regularizacionVentas.regularizacionId))
    .innerJoin(documentos, eq(documentos.id, regularizaciones.documentoDeLibroId))
    .where(and(eq(regularizacionVentas.ventaId, ventaId), eq(regularizacionVentas.vigente, true)))
    .limit(1);
  return fila ? [fila.serie, fila.numero].filter(Boolean).join('-') : null;
}

export async function esDeUnaFacturaDelDia(ventaId: string): Promise<boolean> {
  const [fila] = await transaccionEnCurso()
    .select({ id: regularizacionVentas.id })
    .from(regularizacionVentas)
    .innerJoin(regularizaciones, eq(regularizaciones.id, regularizacionVentas.regularizacionId))
    .where(
      and(
        eq(regularizacionVentas.ventaId, ventaId),
        eq(regularizacionVentas.vigente, true),
        isNotNull(regularizaciones.diaDeLasVentas),
      ),
    )
    .limit(1);
  return fila !== undefined;
}
