/** Las líneas retenidas para un tercero en planillas aprobadas, con lo que la base dice de cada una. */
import { sql, type SQL } from 'drizzle-orm';
import type { ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { TipoDePlanilla } from '../../dominio/datos-de-planilla.js';

export type FilaRetenida = {
  id: string;
  descuento_id: string;
  clase: ClaseDeDescuento;
  trabajador_id: string;
  trabajador_nombre: string | null;
  recibo_id: string;
  planilla_id: string;
  tipo_de_planilla: TipoDePlanilla;
  grupo_de_la_planilla: string;
  desde: string;
  hasta: string;
  periodo_desde: string;
  periodo_hasta: string;
  fecha_de_devengo: string;
  medicion: unknown;
  monto: string;
  monto_en_disputa: string | null;
  piso: string;
  hubo_otro: boolean;
  tras_el_cese: boolean;
  pagado_libre: string;
  pagado_liberado: string;
  liberable: string;
  liberaciones: Array<{ monto: string; nombradas: string[] }>;
  autorizo_la_liberacion: boolean;
  coincidencias: string[];
  beneficiario_id: string | null;
  beneficiario_nombre: string | null;
  referencia: string | null;
  localidad_id: string;
  grupo_de_pago_id: string;
  cobrado: boolean;
  alimentos_sin_caber: boolean;
};

/** Lo pagado con pagos vigentes, sin liberación y con ella. */
const pagado = sql`left join lateral (
  select coalesce(sum(n.monto) filter (where n.autorizacion_id is null), 0)::text as libre,
         coalesce(sum(n.monto) filter (where n.autorizacion_id is not null), 0)::text as liberado
    from planilla.renglones_de_pago_de_retencion n
    join planilla.pagos_de_retenciones g on g.id = n.pago_id and g.estado = 'vigente'
   where n.linea_de_recibo_id = l.id) pg on true`;

/** Lo pagado con pagos vigentes de la autorización `a`. */
const pagadoCon = sql`coalesce((select sum(n.monto) from planilla.renglones_de_pago_de_retencion n
  join planilla.pagos_de_retenciones g on g.id = n.pago_id and g.estado = 'vigente'
 where n.autorizacion_id = a.id), 0)`;

/** Lo autorizado a liberar que todavía sirve, menos lo ya pagado con cada autorización. */
const liberable = sql`left join lateral (
  select coalesce(sum(greatest(a.monto - ${pagadoCon}, 0)), 0)::text as monto,
         coalesce(bool_or(a.resuelta_por = nullif(current_setting('app.usuario_id', true), '')::uuid), false) as mia
    from planilla.autorizaciones_de_embargos a
   where a.linea_de_recibo_id = l.id and a.tipo = 'liberar' and a.estado = 'autorizada'
     and planilla.liberacion_sirve(a.id)) lib on true`;

/** Cada liberación de la línea: todo lo suyo si todavía sirve, o lo pagado, con las órdenes que nombra. */
const liberaciones = sql`left join lateral (
  select coalesce(json_agg(json_build_object('monto', x.monto::text, 'nombradas', x.nombradas)), '[]') as lista
    from (select (case when planilla.liberacion_sirve(a.id) then a.monto else ${pagadoCon} end) as monto,
                 array(select r.descuento_id union
                       select m.descuento_id from planilla.ordenes_de_la_resolucion m
                        where m.resolucion_id = r.id) as nombradas
            from planilla.autorizaciones_de_embargos a
            join planilla.resoluciones_de_embargos r on r.id = a.resolucion_id and r.anulada_en is null
           where a.linea_de_recibo_id = l.id and a.tipo = 'liberar') x
   where x.monto > 0) lc on true`;

const columnas = sql`
  select l.id, d.id as descuento_id, d.clase, rc.trabajador_id, tt.nombre_mostrar as trabajador_nombre,
         rc.id as recibo_id, p.id as planilla_id, p.tipo as tipo_de_planilla, p.grupo_de_pago_id as grupo_de_la_planilla,
         p.desde::text as desde, p.hasta::text as hasta, rc.periodo_desde::text as periodo_desde,
         rc.periodo_hasta::text as periodo_hasta, p.fecha_de_devengo::text as fecha_de_devengo,
         rc.medicion_de_embargos as medicion, l.monto::text as monto, l.monto_en_disputa::text as monto_en_disputa,
         planilla.piso_de_disputa(l.id)::text as piso, planilla.hubo_otro_embargo(l.id) as hubo_otro,
         planilla.linea_tras_el_cese(l.id) as tras_el_cese, pg.libre as pagado_libre, pg.liberado as pagado_liberado,
         lib.monto as liberable, lib.mia as autorizo_la_liberacion,
         lc.lista as liberaciones,
         planilla.coincidencias_al_pagar(d.id, array[l.id]) as coincidencias,
         l.beneficiario_acreditado_id as beneficiario_id, tb.nombre_mostrar as beneficiario_nombre, o.referencia,
         l.localidad_id, l.grupo_de_pago_id, rc.estado_de_pago <> 'pendiente' as cobrado,
         exists (select 1 from planilla.lineas_de_recibo x
                   join planilla.descuentos_programados a on a.id = x.descuento_programado_id
                  where x.recibo_id = rc.id and a.clase = 'embargo_alimentos' and x.pendiente_no_descontado > 0)
           as alimentos_sin_caber`;

const origen = sql`
    from planilla.lineas_de_recibo l
    join planilla.recibos rc on rc.id = l.recibo_id and rc.vigente
    join planilla.planillas p on p.id = rc.planilla_id and p.estado in ('aprobada', 'pagada')
    join planilla.descuentos_programados d on d.id = l.descuento_programado_id
     and d.clase in ('embargo_alimentos', 'embargo_comun', 'cuota_sindical', 'prestamo_de_tercero', 'otro_voluntario')
    left join planilla.ordenes_de_embargo o on o.descuento_id = d.id
    left join planilla.trabajadores t on t.id = rc.trabajador_id
    left join terceros.terceros tt on tt.id = t.tercero_id
    left join terceros.terceros tb on tb.id = l.beneficiario_acreditado_id and tb.cuenta_id = d.cuenta_id
    ${pagado}
    ${liberable}
    ${liberaciones}
   where l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   order by p.fecha_de_devengo, l.id`;

export const consultaDeLineasRetenidas = (): SQL => sql`${columnas} ${origen}`;
