/** Lo reasignado que todavía no se ha pagado, con la orden que lo recibe. */
import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ReasignacionPorPagar } from '../../aplicacion/puertos/puertos-de-retenciones.js';

type Fila = Omit<ReasignacionPorPagar, 'montoCentavos' | 'porPagarCentavos'> & { monto: string; pagado: string };

const origen = sql`
      from planilla.autorizaciones_de_embargos a
      join planilla.lineas_de_recibo l on l.id = a.linea_de_recibo_id
      join planilla.recibos rc on rc.id = l.recibo_id
      join planilla.descuentos_programados d on d.id = a.orden_destino_id
      left join planilla.ordenes_de_embargo o on o.descuento_id = d.id
      left join planilla.ordenes_de_embargo oa on oa.descuento_id = a.descuento_id
      left join planilla.trabajadores t on t.id = rc.trabajador_id
      left join terceros.terceros tt on tt.id = t.tercero_id
      left join terceros.terceros tb on tb.id = a.beneficiario_visto_id and tb.cuenta_id = d.cuenta_id
     where a.tipo = 'reasignar' and a.estado = 'autorizada'
       and a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     order by rc.periodo_hasta, a.id`;

const columnas = sql`
    select a.id as "autorizacionId", a.resolucion_id as "resolucionId", l.id as "lineaId", rc.planilla_id as "planillaId",
           rc.periodo_desde::text as "periodoDesde", rc.periodo_hasta::text as "periodoHasta",
           a.descuento_id as "descuentoDeOrigenId", d.id as "descuentoId", d.clase, rc.trabajador_id as "trabajadorId",
           tt.nombre_mostrar as "trabajadorNombre", a.beneficiario_visto_id as "beneficiarioId",
           tb.nombre_mostrar as "beneficiarioNombre", o.referencia, oa.referencia as "referenciaDeOrigen",
           l.localidad_id as "localidadId", l.grupo_de_pago_id as "grupoDePagoId", a.monto::text as monto,
           coalesce((select sum(n.monto) from planilla.renglones_de_pago_de_retencion n
               join planilla.pagos_de_retenciones g on g.id = n.pago_id and g.estado = 'vigente'
              where n.autorizacion_id = a.id), 0)::text as pagado,
           planilla.reasignacion_sirve(a.id) as sirve,
           coalesce(a.resuelta_por = nullif(current_setting('app.usuario_id', true), '')::uuid, false) as propia,
           planilla.coincidencias_al_pagar(d.id, array[l.id]) as coincidencias`;

export async function reasignacionesPorPagar(): Promise<ReasignacionPorPagar[]> {
  const { rows } = await transaccionEnCurso().execute<Fila & Record<string, unknown>>(sql`${columnas} ${origen}`);
  return rows
    .map(({ monto, pagado, ...fila }) => ({
      ...fila,
      montoCentavos: aCentavos(monto),
      porPagarCentavos: aCentavos(monto) - aCentavos(pagado),
    }))
    .filter(({ porPagarCentavos }) => porPagarCentavos > 0);
}
