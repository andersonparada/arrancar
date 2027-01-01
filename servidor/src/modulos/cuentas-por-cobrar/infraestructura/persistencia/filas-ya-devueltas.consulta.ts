import { and, eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FilaYaDevuelta } from '../../dominio/iva-de-la-devolucion.js';
import { devolucionesDeVenta, lineasDeDevolucion } from './devoluciones-de-venta.tablas.js';

/** Las filas de las devoluciones vigentes de la venta, con el IVA que cada una rebajó (D6). */
export async function filasYaDevueltasDe(ventaId: string): Promise<FilaYaDevuelta[]> {
  const filas = await transaccionEnCurso()
    .select({
      devolucionId: lineasDeDevolucion.devolucionId,
      lineaId: lineasDeDevolucion.lineaDeVentaId,
      monto: lineasDeDevolucion.monto,
      iva: lineasDeDevolucion.ivaRebajado,
    })
    .from(lineasDeDevolucion)
    .innerJoin(devolucionesDeVenta, eq(devolucionesDeVenta.id, lineasDeDevolucion.devolucionId))
    .where(and(eq(devolucionesDeVenta.ventaId, ventaId), eq(devolucionesDeVenta.estado, 'vigente')));
  return filas.map(({ monto, iva, ...fila }) => ({
    ...fila,
    montoCentavos: aCentavos(monto),
    ivaCentavos: iva === null ? null : aCentavos(iva),
  }));
}
