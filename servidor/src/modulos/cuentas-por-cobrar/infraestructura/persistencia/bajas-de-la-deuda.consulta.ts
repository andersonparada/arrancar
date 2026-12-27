import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BajasDeLaDeuda } from '../../dominio/venta-por-devolver.js';

const castigadoSinRecuperar = (cargoId: string) => sql`
  coalesce((select sum(k.monto) from cuentas_por_cobrar.castigos k
    where k.cargo_id = ${cargoId} and k.estado = 'vigente'), 0)
  - coalesce((select sum(r.monto) from cuentas_por_cobrar.recuperaciones r
    join cuentas_por_cobrar.castigos k on k.id = r.castigo_id
    where k.cargo_id = ${cargoId} and k.estado = 'vigente' and r.estado = 'vigente'), 0)`;

/** Lo que bajó la deuda de un cargo sin ser dinero firme: castigos, diferencias perdonadas y cheques. */
export async function bajasDeLaDeudaDe(cargoId: string): Promise<BajasDeLaDeuda> {
  const { rows } = await transaccionEnCurso().execute<{ castigado: string; perdonada: boolean; cheque: boolean }>(sql`
    select (${castigadoSinRecuperar(cargoId)})::text as castigado,
      exists (select 1 from cuentas_por_cobrar.ajustes_de_saldo a
        where a.documento_id = ${cargoId} and a.causa = 'diferencia_menor' and a.estado = 'vigente') as perdonada,
      exists (select 1 from cuentas_por_cobrar.aplicaciones_de_cobros a
        join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
        where a.cargo_id = ${cargoId} and a.vigente and c.estado = 'vigente' and c.medio = 'cheque') as cheque`);
  const { castigado, perdonada, cheque } = rows[0]!;
  return {
    castigadoSinRecuperarCentavos: aCentavos(castigado),
    conDiferenciasPerdonadas: perdonada,
    abonadaConCheque: cheque,
  };
}
