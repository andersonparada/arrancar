import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  BusquedaDeDisponibles,
  ListaDeMovimientosDisponibles,
  MovimientoDisponibleDto,
  MovimientosDisponibles,
} from '../../aplicacion/puertos/puertos-de-pagos.js';

const MAXIMO = 100;

const aplicado = sql`(select coalesce(sum(p.monto), 0) from libro_de_compras.pagos_de_documentos p
  where p.movimiento_bancario_id = m.id and p.estado = 'vigente')`;

const sinTildes = (texto: SQL) => sql`translate(lower(${texto}), 'áéíóúü', 'aeiouu')`;

const comoPatron = (texto: string) => texto.replace(/[%_\\]/g, '\\$&');

/** Por número, beneficiario o monto; el monto se puede escribir como se lee («Q1,500»). */
function queCoincida(buscar: string | undefined): SQL {
  if (!buscar) return sql``;
  const patron = `%${comoPatron(buscar)}%`;
  const monto = buscar.replace(/^q\s*/i, '').replaceAll(',', '');
  const porMonto = /^\d+(\.\d{0,2})?$/.test(monto) ? sql` or m.monto::numeric(14,2)::text like ${`${monto}%`}` : sql``;
  return sql`and (coalesce(m.referencia, m.numero::text) ilike ${patron}
    or ${sinTildes(sql`m.beneficiario`)} like ${sinTildes(sql`${patron}`)}${porMonto})`;
}

const columnas = sql`m.id, m.fecha::text as fecha, m.tipo, coalesce(m.referencia, m.numero::text) as numero,
  b.nombre as cuenta, m.beneficiario, c.nombre as concepto, m.monto::numeric(14,2)::text as monto`;

/** Con Cuentas por pagar, «Pago a proveedores» espera allí: no paga una factura de este libro. */
const sinLosDeCuentasPorPagar = sql`and c.clave_de_sistema is distinct from 'pago_a_proveedor'`;

const origen = sql`bancos.movimientos m
  join bancos.cuentas_bancarias b on b.id = m.cuenta_bancaria_id
  join bancos.conceptos c on c.id = m.concepto_id`;

/**
 * Los movimientos que `MovimientoDelPago` aceptaría (salvo lo que otro módulo tenga ligado, que se dice al guardar).
 * Las tablas de Bancos solo se limitan por empresa: el permiso `bancos.movimientos.ver` lo exige quien llama.
 */
export class MovimientosDisponiblesDrizzle implements MovimientosDisponibles {
  async porIds(ids: readonly string[]): Promise<MovimientoDisponibleDto[]> {
    if (ids.length === 0) return [];
    const lista = sql.join(
      ids.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute(sql`
      select ${columnas}, m.monto::numeric(14,2)::text as disponible
        from ${origen} where m.id in (${lista})`);
    return rows as unknown as MovimientoDisponibleDto[];
  }

  async listar({ sentido, buscar, conCuentasPorPagar }: BusquedaDeDisponibles): Promise<ListaDeMovimientosDisponibles> {
    const tipos = sentido === 'pago' ? sql`('cheque', 'debito')` : sql`('credito')`;
    const { rows } = await transaccionEnCurso().execute(sql`
      select ${columnas}, (m.monto - ${aplicado})::numeric(14,2)::text as disponible
        from ${origen}
       where m.tipo in ${tipos} and m.moneda = 'GTQ' and m.anulado_en is null and m.revertido_en is null
         and m.modulo_de_origen is null and m.transferencia_id is null and m.revierte_a_id is null
         and not m.saldo_inicial ${conCuentasPorPagar ? sinLosDeCuentasPorPagar : sql``}
         and not exists (select 1 from bancos.desglose_de_movimientos x where x.movimiento_id = m.id)
         and m.monto > ${aplicado} ${queCoincida(buscar)}
       order by m.fecha desc, m.id
       limit ${MAXIMO + 1}`);
    const movimientos = rows as unknown as MovimientoDisponibleDto[];
    return { movimientos: movimientos.slice(0, MAXIMO), hayMas: movimientos.length > MAXIMO };
  }
}
