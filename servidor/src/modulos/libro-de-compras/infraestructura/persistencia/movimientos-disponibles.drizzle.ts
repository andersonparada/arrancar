import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MovimientoDisponibleDto, MovimientosDisponibles } from '../../aplicacion/puertos/puertos-de-pagos.js';

const MAXIMO = 100;

const aplicado = sql`(select coalesce(sum(p.monto), 0) from libro_de_compras.pagos_de_documentos p
  where p.movimiento_bancario_id = m.id and p.estado = 'vigente')`;

/**
 * Los movimientos que `MovimientoDelPago` aceptaría (salvo lo que otro módulo tenga ligado, que se dice al guardar).
 * RLS deja solo las cuentas que el usuario puede ver.
 */
export class MovimientosDisponiblesDrizzle implements MovimientosDisponibles {
  async listar(sentido: 'pago' | 'devolucion'): Promise<MovimientoDisponibleDto[]> {
    const tipos = sentido === 'pago' ? sql`('cheque', 'debito')` : sql`('credito')`;
    const { rows } = await transaccionEnCurso().execute(sql`
      select m.id, m.fecha::text as fecha, m.tipo, coalesce(m.referencia, m.numero::text) as numero,
             b.nombre as cuenta, m.beneficiario, c.nombre as concepto, m.monto::numeric(14,2)::text as monto,
             (m.monto - ${aplicado})::numeric(14,2)::text as disponible
        from bancos.movimientos m
        join bancos.cuentas_bancarias b on b.id = m.cuenta_bancaria_id
        join bancos.conceptos c on c.id = m.concepto_id
       where m.tipo in ${tipos} and m.moneda = 'GTQ' and m.anulado_en is null and m.revertido_en is null
         and m.modulo_de_origen is null and m.transferencia_id is null and m.revierte_a_id is null
         and not m.saldo_inicial and c.clave_de_sistema is distinct from 'pago_a_proveedor'
         and not exists (select 1 from bancos.desglose_de_movimientos x where x.movimiento_id = m.id)
         and m.monto > ${aplicado}
       order by m.fecha desc, m.id
       limit ${MAXIMO}`);
    return rows as unknown as MovimientoDisponibleDto[];
  }
}
