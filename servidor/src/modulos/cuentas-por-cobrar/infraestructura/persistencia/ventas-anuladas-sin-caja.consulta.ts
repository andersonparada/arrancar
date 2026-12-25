import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { VentaSinCajaAnulada } from '../../aplicacion/puertos/puertos-de-la-revision-de-directos.js';
import { nombreDe } from './directos-del-rango.consulta.js';

const autorizadora = sql`cuentas_por_cobrar.autorizadora_de_operacion(v.autorizacion_de_anulacion_id)`;

/** Los pagos sin caja de las ventas anuladas en el período (`pagos_de_venta` tiene alcance por caja). */
export async function ventasAnuladas(rango: { desde: string; hasta: string }): Promise<VentaSinCajaAnulada[]> {
  const { rows } = await transaccionEnCurso().execute<Record<string, unknown>>(sql`
    select v.id as "ventaId", v.fecha_de_anulacion::text as "fechaDeAnulacion", v.fecha::text as "fechaDeVenta",
      coalesce(v.numero_impreso, v.foto_fiscal->>'numeroDeFactura', v.numero::text) as numero, v.nombre_del_cliente as cliente, m.nombre as medio,
      p.monto::text as monto, p.devuelto_con as "devueltoCon", ${nombreDe(sql`v.vendida_por`)} as vendio,
      ${nombreDe(sql`v.anulado_por`)} as anulo, ${nombreDe(autorizadora)} as autorizo,
      coalesce(${autorizadora} = v.anulado_por, true) as autoaprobada
    from cuentas_por_cobrar.pagos_de_venta p
    join cuentas_por_cobrar.ventas v on v.id = p.venta_id
    join cuentas_por_cobrar.medios_de_pago m on m.id = p.medio_id
    where p.devuelto_con is not null and v.fecha_de_anulacion between ${rango.desde}::date and ${rango.hasta}::date
    order by v.fecha_de_anulacion, v.anio_de_numero, v.numero, p.id`);
  return rows.map(({ monto, ...fila }) => ({
    ...(fila as unknown as VentaSinCajaAnulada),
    montoCentavos: aCentavos(String(monto)),
  }));
}
