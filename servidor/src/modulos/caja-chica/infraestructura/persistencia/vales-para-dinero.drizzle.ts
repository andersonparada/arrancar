import { and, eq, gte, isNotNull, sql } from 'drizzle-orm';
import { momentoDeRegistro } from '../../../core/base-datos/momento-de-registro.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DineroDirecto } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { comprobantes } from './comprobantes.tablas.js';

/** Los vales de gasto (sin factura) vigentes; los documentos los cuenta el Libro de compras. */
export async function valesDeGasto(desde: string): Promise<DineroDirecto[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: comprobantes.id,
      registradoEn: momentoDeRegistro(comprobantes.creadoEn),
      mes: sql<string>`to_char(${comprobantes.fecha}, 'YYYY-MM-01')`,
      monto: comprobantes.monto,
      conceptoDeGastoId: sql<string>`${comprobantes.conceptoDeGastoId}`,
    })
    .from(comprobantes)
    .where(
      and(
        eq(comprobantes.clase, 'vale_de_gasto'),
        eq(comprobantes.estado, 'vigente'),
        isNotNull(comprobantes.conceptoDeGastoId),
        gte(comprobantes.fecha, desde),
      ),
    );
  return filas.map(({ monto, ...fila }) => ({ ...fila, clase: 'gasto', centavos: aCentavos(monto) }));
}
