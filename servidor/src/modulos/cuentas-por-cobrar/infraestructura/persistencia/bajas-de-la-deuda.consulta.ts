import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BajasDeLaDeuda } from '../../dominio/venta-por-devolver.js';

type FilaDeBajas = {
  castigado: string;
  perdonada: boolean;
  cheque: boolean;
  retenido: string;
  rebajado: string;
};

const castigadoSinRecuperar = (cargoId: string) => sql`
  coalesce((select sum(k.monto) from cuentas_por_cobrar.castigos k
    where k.cargo_id = ${cargoId} and k.estado = 'vigente'), 0)
  - coalesce((select sum(r.monto) from cuentas_por_cobrar.recuperaciones r
    join cuentas_por_cobrar.castigos k on k.id = r.castigo_id
    where k.cargo_id = ${cargoId} and k.estado = 'vigente' and r.estado = 'vigente'), 0)`;

const retenido = (cargoId: string) => sql`
  coalesce((select sum(t.monto) from cuentas_por_cobrar.retenciones_aplicadas t
    where t.cargo_id = ${cargoId} and t.vigente), 0)`;

/** La nota `n` no es la de una devolución de mercadería (esas ya cuentan como devuelto). */
const noEsDeDevolucion = sql`n.devolucion_de_venta_id is null and not exists (
  select 1 from cuentas_por_cobrar.devoluciones_de_venta v
    join cuentas_por_cobrar.certificaciones_fel f on f.id = v.certificacion_id
    where v.estado = 'vigente' and f.documento_de_libro_id = n.documento_id)`;

/**
 * Lo que rebaja la venta sin dinero: las notas sobre su factura (enteras: lo que les sobra ya queda a favor), las notas
 * sin documento afectado aplicadas a mano y lo saldado contra la cuenta de apertura. El saldo a favor que viene de otra
 * venta o de antes de empezar sí es dinero.
 */
const rebajadoSinDinero = (cargoId: string) => sql`
  coalesce((select sum(n.total) from cuentas_por_cobrar.documentos n
    where n.documento_afectado_id = ${cargoId} and n.clase = 'abono' and n.estado = 'vigente'
      and ${noEsDeDevolucion}), 0)
  + coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_abonos a
    join cuentas_por_cobrar.documentos n on n.id = a.abono_id
    where a.cargo_id = ${cargoId} and a.vigente and n.origen = 'libro_de_ventas'
      and n.documento_afectado_id is null and ${noEsDeDevolucion}), 0)
  + coalesce((select sum(a.monto) from cuentas_por_cobrar.aplicaciones_de_cobros a
    join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
    where a.cargo_id = ${cargoId} and a.vigente and c.estado = 'vigente' and c.forma in ('cuenta_de_apertura', 'compensacion')), 0)`;

/** Lo que bajó la deuda de un cargo sin ser dinero firme: castigos, perdones, retenciones, notas y cheques. */
export async function bajasDeLaDeudaDe(cargoId: string): Promise<BajasDeLaDeuda> {
  const { rows } = await transaccionEnCurso().execute<FilaDeBajas>(sql`
    select (${castigadoSinRecuperar(cargoId)})::text as castigado,
      (${retenido(cargoId)})::text as retenido,
      (${rebajadoSinDinero(cargoId)})::text as rebajado,
      exists (select 1 from cuentas_por_cobrar.ajustes_de_saldo a
        where a.documento_id = ${cargoId} and a.causa = 'diferencia_menor' and a.estado = 'vigente') as perdonada,
      exists (select 1 from cuentas_por_cobrar.aplicaciones_de_cobros a
        join cuentas_por_cobrar.cobros c on c.id = a.cobro_id
        where a.cargo_id = ${cargoId} and a.vigente and c.estado = 'vigente' and c.medio = 'cheque') as cheque`);
  const { castigado, perdonada, cheque, retenido: retencion, rebajado } = rows[0]!;
  return {
    castigadoSinRecuperarCentavos: aCentavos(castigado),
    conDiferenciasPerdonadas: perdonada,
    abonadaConCheque: cheque,
    retenidoCentavos: aCentavos(retencion),
    rebajadoSinDineroCentavos: aCentavos(rebajado),
  };
}
