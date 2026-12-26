import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { nombreCompleto } from '../../../core/identidad/infraestructura/persistencia/consultas-usuarios.drizzle.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type {
  ConsultasDeLiberaciones,
  LadoDelTraslado,
  PedidoDeDestino,
  TrasladoParaContabilidad,
  ReceptorDeLaOrden,
} from '../../aplicacion/puertos/puertos-de-liberaciones.js';
import { destinoDeReasignacion } from './destino-de-reasignacion.drizzle.js';

async function filas<Fila extends Record<string, unknown>>(consulta: SQL): Promise<Fila[]> {
  return (await transaccionEnCurso().execute<Fila>(consulta)).rows as Fila[];
}

export class ConsultasDeLiberacionesDrizzle implements ConsultasDeLiberaciones {
  async datosDelTraslado(autorizacionId: string): Promise<TrasladoParaContabilidad> {
    const [fila] = await filas<{ monto: string; origen: LadoDelTraslado; destino: LadoDelTraslado }>(sql`
      select a.monto::text as monto,
             json_build_object('clase', d.clase, 'beneficiarioTerceroId', l.beneficiario_acreditado_id,
               'referencia', o.referencia) as origen,
             json_build_object('clase', e.clase, 'beneficiarioTerceroId', a.beneficiario_visto_id,
               'referencia', p.referencia) as destino
        from planilla.autorizaciones_de_embargos a
        join planilla.lineas_de_recibo l on l.id = a.linea_de_recibo_id
        join planilla.descuentos_programados d on d.id = a.descuento_id
        join planilla.descuentos_programados e on e.id = a.orden_destino_id
        left join planilla.ordenes_de_embargo o on o.descuento_id = d.id
        left join planilla.ordenes_de_embargo p on p.descuento_id = e.id
       where a.id = ${autorizacionId}::uuid`);
    const { monto, origen, destino } = fila!;
    return { montoCentavos: aCentavos(monto), origen, destino };
  }

  destinoDeReasignacion(pedido: PedidoDeDestino) {
    return destinoDeReasignacion(pedido);
  }

  async receptorDe(descuentoId: string): Promise<ReceptorDeLaOrden> {
    const [fila] = await filas<Record<keyof ReceptorDeLaOrden, string | null>>(sql`
      select o.entrega_ordenada as "entregaOrdenada", o.receptor_ordenado as "receptorOrdenado",
             o.cuenta_de_entrega as "cuentaDeEntrega", d.beneficiario_tercero_id as "beneficiarioId",
             o.receptor_fijado_por as "fijadoPor", ${nombreCompleto} as "fijadoPorNombre"
        from planilla.descuentos_programados d
        join planilla.ordenes_de_embargo o on o.descuento_id = d.id
        left join ${usuarios} on ${usuarios.id} = o.receptor_fijado_por
       where d.id = ${descuentoId}::uuid`);
    return fila as ReceptorDeLaOrden;
  }

  async registradores(descuentoIds: readonly string[]): Promise<Map<string, string | null>> {
    if (descuentoIds.length === 0) return new Map();
    const ids = sql.join(
      descuentoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const leidas = await filas<{ id: string; nombre: string | null }>(sql`
      select d.id, ${nombreCompleto} as nombre from planilla.descuentos_programados d
        left join ${usuarios} on ${usuarios.id} = d.creado_por
       where d.id in (${ids})`);
    return new Map(leidas.map(({ id, nombre }) => [id, nombre?.trim() || null]));
  }

  async hayPendiente(lineaDeReciboId: string): Promise<boolean> {
    const [fila] = await filas<{ hay: boolean }>(sql`
      select exists (select 1 from planilla.autorizaciones_de_embargos
        where linea_de_recibo_id = ${lineaDeReciboId}::uuid and tipo in ('liberar', 'reasignar') and estado = 'solicitada') as hay`);
    return fila?.hay === true;
  }

  async pagado(autorizacionId: string): Promise<number> {
    const [fila] = await filas<{ monto: string }>(sql`
      select coalesce(sum(n.monto), 0)::text as monto from planilla.renglones_de_pago_de_retencion n
        join planilla.pagos_de_retenciones g on g.id = n.pago_id and g.estado = 'vigente'
       where n.autorizacion_id = ${autorizacionId}::uuid`);
    return aCentavos(fila?.monto ?? '0');
  }

  async sirve(autorizacionId: string): Promise<boolean> {
    const [fila] = await filas<{ sirve: boolean }>(
      sql`select case tipo when 'reasignar' then planilla.reasignacion_sirve(id)
            else planilla.liberacion_sirve(id) end as sirve
          from planilla.autorizaciones_de_embargos where id = ${autorizacionId}::uuid`,
    );
    return fila?.sirve === true;
  }
}
