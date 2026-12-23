import { and, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { abonosYReintegros } from './abonos-y-reintegros.tablas.js';

/** Lo abonado y lo reintegrado (vigentes) de un descuento, en centavos. */
export interface SumasDeAbonos {
  abonado: number;
  reintegrado: number;
  /** Reintegros registrados que aún no se pagan. */
  reintegradoPorPagar: number;
}

const { monto, tipo, estado } = abonosYReintegros;

/** Los vigentes de cada tipo y, aparte, los reintegros que todavía no se pagan. */
const SUMAS = {
  abonado: sql<string>`coalesce(sum(${monto}) filter (where ${tipo} = 'abono' and ${estado} = 'vigente'), 0)`,
  reintegrado: sql<string>`coalesce(sum(${monto}) filter (where ${tipo} = 'reintegro' and ${estado} = 'vigente'), 0)`,
  porPagar: sql<string>`coalesce(sum(${monto}) filter (where ${estado} = 'por_pagar'), 0)`,
};

const sumasEnCentavos = (fila: { abonado: string; reintegrado: string; porPagar: string }): SumasDeAbonos => ({
  abonado: aCentavos(fila.abonado),
  reintegrado: aCentavos(fila.reintegrado),
  reintegradoPorPagar: aCentavos(fila.porPagar),
});

/**
 * Lo abonado y lo reintegrado de cada descuento. La tabla tiene el mismo alcance que el descuento (RLS), así que quien ve el
 * descuento ve sus abonos. Un descuento sin abonos no aparece en el mapa.
 */
export async function sumasDeAbonosPorDescuento(descuentoIds: readonly string[]): Promise<Map<string, SumasDeAbonos>> {
  if (descuentoIds.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({
      descuentoId: abonosYReintegros.descuentoId,
      ...SUMAS,
    })
    .from(abonosYReintegros)
    .where(
      and(
        inArray(abonosYReintegros.descuentoId, [...descuentoIds]),
        inArray(abonosYReintegros.estado, ['vigente', 'por_pagar']),
      ),
    )
    .groupBy(abonosYReintegros.descuentoId);
  return new Map(filas.map((fila) => [fila.descuentoId, sumasEnCentavos(fila)]));
}
