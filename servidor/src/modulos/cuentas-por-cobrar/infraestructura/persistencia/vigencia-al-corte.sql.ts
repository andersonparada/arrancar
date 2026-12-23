import { sql, type SQL } from 'drizzle-orm';

/**
 * Condición: el cobro `cuentas_por_cobrar.cobros` contaba al corte. Es de esa fecha o antes y sigue vigente, o su baja
 * (anulación o rechazo) es posterior; el día de la baja ya no cuenta. Es el único criterio de todo saldo de cobros a una
 * fecha: anular nunca cambia los saldos de fechas anteriores.
 */
export const cobroContabaAl = (corte: string | SQL) => sql`(cuentas_por_cobrar.cobros.fecha <= ${corte}::date
  and (cuentas_por_cobrar.cobros.estado = 'vigente'
    or coalesce(cuentas_por_cobrar.cobros.fecha_de_anulacion, cuentas_por_cobrar.cobros.fecha_de_rechazo) > ${corte}::date))`;
