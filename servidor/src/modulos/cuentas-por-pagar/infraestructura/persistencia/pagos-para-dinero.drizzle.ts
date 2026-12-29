import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoPendiente } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { saldosAlCorte, type ParametrosDeCorte } from './saldos-al-corte.sql.js';

type Fila = { proveedor: string; fecha: string; monto: string };

/** Lo que se debe a cada proveedor, por vencimiento y en quetzales; las notas de crédito sin aplicar restan. */
export async function pagosPendientesDeProveedores(corte: ParametrosDeCorte): Promise<PagoPendiente[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    with ${saldosAlCorte(corte)}
    select t.nombre_mostrar as proveedor,
           coalesce(s.vencimiento, s.fecha_emision)::text as fecha,
           sum(round(case when s.es_nota then -s.saldo else s.saldo end * s.tipo_de_cambio, 2))::text as monto
      from saldos s
      join terceros.proveedores p on p.id = s.proveedor_id
      join terceros.terceros t on t.id = p.tercero_id
     where s.saldo <> 0
     group by t.nombre_mostrar, coalesce(s.vencimiento, s.fecha_emision)`);
  return rows.map(({ proveedor, fecha, monto }) => ({
    sentido: 'sale',
    concepto: proveedor,
    fecha,
    centavos: aCentavos(monto),
  }));
}
