import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

/**
 * Qué pasa con las retenciones de un documento que entró a la cartera (§24.10-L1). Las que había al **primer ingreso**
 * (`baja_sin_cartera_id`) ya bajaron «Clientes sin auxiliar» (el cargo entró por el saldo): la cartera no las vuelve a
 * descontar. Las posteriores son de la cartera y no bajan el saldo sin cartera. `alias` es la tabla o el alias de las
 * retenciones.
 */
const sinIngreso = (alias: string): string =>
  `not exists (select 1 from libro_de_ventas.bajas_sin_cartera b where b.documento_id = ${alias}.documento_id
    and b.clase = 'por_cobrar_sin_cartera' and b.estado = 'vigente')`;

/** La retención baja «Clientes sin auxiliar»: no hubo ingreso o ya estaba descontada en él. */
export const bajaClientesSinAuxiliar = (alias: string): string =>
  `(${alias}.baja_sin_cartera_id is not null or ${sinIngreso(alias)})`;

/** La cartera todavía puede descontarla: no fue parte del saldo que se ingresó. */
export const laPuedeDescontarLaCartera = (alias: string): string =>
  `(${alias}.baja_sin_cartera_id is null or ${sinIngreso(alias)})`;

/** Al primer ingreso, las retenciones vigentes del documento quedan marcadas como ya descontadas del cargo. */
export async function marcarLasRetencionesDescontadas(documentoId: string, bajaId: string): Promise<void> {
  await transaccionEnCurso()
    .update(retencionesRecibidas)
    .set({ bajaSinCarteraId: bajaId, actualizadoEn: new Date() })
    .where(and(eq(retencionesRecibidas.documentoId, documentoId), eq(retencionesRecibidas.estado, 'vigente')));
}
