import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DepositoPorRevisar } from '../../aplicacion/puertos/puertos-del-efectivo-directo.js';

const anotado = sql`(x.creado_en at time zone 'America/Guatemala')::date`;

const enElPeriodo = (dia: ReturnType<typeof sql>, { desde, hasta }: { desde: string; hasta: string }) =>
  sql`${dia} between ${desde}::date and ${hasta}::date`;

/** Depósitos con exceso, anotados tarde o que corrigen a otro, por su fecha o por el día en que se anotaron. */
export async function depositosPorRevisar(rango: { desde: string; hasta: string }): Promise<DepositoPorRevisar[]> {
  const { rows } = await transaccionEnCurso().execute<Record<string, unknown>>(sql`
    select x.fecha::text as fecha, ${anotado}::text as "anotadoEl", x.total_de_recibos::text as total,
      x.monto_depositado::text as depositado, a.monto_depositado::text as "depositadoAnterior",
      x.exceso_sobre_lo_guardado::text as exceso, x.sobre_el_tope_de_hoy::text as sobre,
      x.motivo_de_exceso as "motivoDeExceso", x.motivo_de_correccion as "motivoDeCorreccion",
      a.fecha::text as "fechaAnterior", a.total_de_recibos::text as anterior, x.estado = 'anulado' as anulado,
      (select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u
        where u.id = x.creado_por) as "registradoPor"
    from cuentas_por_cobrar.depositos_de_efectivo x
    left join cuentas_por_cobrar.depositos_de_efectivo a on a.id = x.reemplaza_a_id
    where (x.exceso_sobre_lo_guardado > 0 or x.sobre_el_tope_de_hoy > 0 or x.reemplaza_a_id is not null)
      and (${enElPeriodo(sql`x.fecha`, rango)} or ${enElPeriodo(anotado, rango)})
    order by x.fecha, x.creado_en`);
  return rows.map(({ total, depositado, exceso, sobre, anterior, depositadoAnterior, ...fila }) => ({
    ...(fila as unknown as DepositoPorRevisar),
    totalCentavos: aCentavos(String(total)),
    excesoCentavos: aCentavos(String(exceso)),
    sobreElTopeCentavos: aCentavos(String(sobre)),
    depositadoCentavos: aCentavos(String(depositado)),
    anteriorCentavos: anterior === null ? null : aCentavos(String(anterior)),
    depositadoAnteriorCentavos: depositadoAnterior === null ? null : aCentavos(String(depositadoAnterior)),
  }));
}
