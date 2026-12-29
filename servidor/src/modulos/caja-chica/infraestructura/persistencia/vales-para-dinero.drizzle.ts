import { and, eq, gte, isNotNull, isNull, sql } from 'drizzle-orm';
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

/**
 * Lo que falta pagar de las facturas que esperan fondo en la bandeja: todavía no bajan el saldo de ningún fondo. Las
 * notas de crédito restan.
 */
export async function facturasSinFondo(): Promise<number> {
  const [fila] = await transaccionEnCurso()
    .select({
      total: sql<string>`coalesce(sum(case when ${comprobantes.resta} then -${comprobantes.monto} else ${comprobantes.monto} end), 0)::text`,
    })
    .from(comprobantes)
    .where(and(eq(comprobantes.clase, 'documento'), eq(comprobantes.estado, 'vigente'), isNull(comprobantes.fondoId)));
  return aCentavos(fila?.total ?? '0');
}
