import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * Las notas de débito «Pago a proveedores» sueltas y vigentes (en cualquier moneda) que no pagan ninguna compra de este
 * libro. Las tablas de Bancos solo se limitan por empresa.
 */
export async function notasDePagoSinLigarEnElLibro(): Promise<string[]> {
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
    select m.id::text as id
      from bancos.movimientos m
      join bancos.conceptos c on c.id = m.concepto_id
     where c.clave_de_sistema = 'pago_a_proveedor' and m.tipo = 'debito'
       and m.anulado_en is null and m.revertido_en is null and m.revierte_a_id is null
       and m.modulo_de_origen is null and m.transferencia_id is null and not m.saldo_inicial
       and not exists (select 1 from libro_de_compras.pagos_de_documentos p
                        where p.movimiento_bancario_id = m.id and p.estado = 'vigente')`);
  return rows.map(({ id }) => id);
}
