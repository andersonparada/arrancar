import { sql, type SQL } from 'drizzle-orm';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { sustitucionesAnuladas } from './sustituciones-anuladas.tablas.js';
import { desdeCuando, fueraDeUnTramoSustituido, saldoSql } from './saldos.sql.js';

/** La factura salió de regularizar una venta de control que al corte ya no se contaba aparte. */
const regularizoUnaVenta = (corte: SQL): SQL => sql`exists (
  select 1 from cuentas_por_cobrar.documentos v where v.sustituido_por_id = ${documentos.id}
    and v.origen = 'venta_de_control' and v.estado = 'sustituido' and v.sustituido_el <= ${corte})`;

/** Factura ya anulada que al corte todavía cubría un comprobante: entonces la venta se contaba en ella. */
const cubriaUnaVentaAl = (corte: SQL): SQL => sql`(${documentos.estado} = 'anulado' and exists (
  select 1 from ${sustitucionesAnuladas} s where s.sustituido_por_id = ${documentos.id}
    and s.desde <= ${corte} and s.hasta > ${corte}))`;

/**
 * Cuántas ventas fiadas anteriores a la fecha de inicio ya no se debían el día anterior (punto 28): no deben cargarse
 * también como saldo inicial. Las de control vigentes (o regularizadas después del corte) y las facturas a crédito (las de
 * contado vencen el mismo día y nunca se debieron); una venta regularizada cuenta una vez. Cuenta cargos, no ventas, que
 * se limitan por caja: así todos reciben el mismo número. Las anuladas no cuentan, salvo la factura que al corte todavía
 * cubría la venta. Cada documento cuenta desde el día en que entró a la cartera.
 */
export function ventasPagadasAntesDe(fechaDeInicio: string): SQL {
  const corte = sql`(${fechaDeInicio}::date - 1)`;
  return sql`select count(*)::int as total from ${documentos}
    where ${documentos.clase} = 'cargo' and ${desdeCuando} <= ${corte}
      and ${saldoSql(corte)} <= 0 and ${fueraDeUnTramoSustituido(corte)}
      and ((${documentos.origen} = 'venta_de_control' and (${documentos.estado} = 'vigente'
          or (${documentos.estado} = 'sustituido' and ${documentos.sustituidoEl} > ${corte})))
        or (${documentos.origen} in ('libro_de_ventas', 'sin_auxiliar') and ${documentos.estado} = 'vigente'
          and (${documentos.vencimiento} > ${documentos.fechaEmision} or ${regularizoUnaVenta(corte)}))
        or ${cubriaUnaVentaAl(corte)})`;
}
