import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeDiasComunes,
  DiaAnotado,
  DiaComunAnulado,
  PlanillaConDias,
  ReemplazoDelRecargo,
  ReferenciaDelMinimo,
} from '../../aplicacion/puertos/puertos-de-dias-comunes.js';
import { CLASE_EN_DESCANSO } from '../../dominio/datos-de-novedad.js';
import { CONCEPTO_EN_DESCANSO } from '../../dominio/reglas-de-novedad.js';
import { conSuRelacion, vigenteEnLaFecha } from './condiciones-de-la-fecha.sql.js';
import { condiciones } from './condiciones.tablas.js';
import { novedades } from './novedades.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

type Fila = DiaAnotado & Record<string, unknown>;

/**
 * Lo que todavía no tomó ninguna planilla y esta pagaría. El finiquito solo mira a quienes liquida: el día de otra persona
 * del grupo lo resuelve la planilla que lo pague.
 */
function libresDe({ id, grupoDePagoId, desde, hasta, aprobada, finiquito }: PlanillaConDias) {
  if (aprobada) return sql`false`;
  const deQuien = finiquito
    ? sql`n.trabajador_id in (select r.trabajador_id from planilla.recibos r where r.planilla_id = ${id}::uuid)`
    : sql`true`;
  return sql`n.planilla_id is null and n.grupo_de_pago_id = ${grupoDePagoId}::uuid
              and n.fecha between ${desde}::date and ${hasta}::date and ${deQuien}`;
}

/** Lo vigente de esas clases que la planilla pagó o pagaría. */
async function vigentesDe(planilla: PlanillaConDias, clases: string[]): Promise<DiaAnotado[]> {
  const { id } = planilla;
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select n.id as "novedadId", n.trabajador_id as "trabajadorId", te.nombre_mostrar as nombre, n.fecha::text as fecha,
           n.clase, n.cantidad::text as cantidad, n.precio::text as precio, n.producido::text as producido, n.unidad_producida as "unidadProducida", n.parte_del_dia::text as "parteDelDia", n.origen, n.observaciones,
           n.concepto_id as "conceptoId", n.descanso_movido_a::text as "descansoMovidoA",
           n.monto::text as monto, n.es_recargo_de_la_tarde as "esRecargoDeLaTarde",
           (select c.unidad from planilla.conceptos c where c.id = n.concepto_id) as unidad,
           exists (select 1 from planilla.conceptos c
                    where c.id = n.concepto_id and c.naturaleza = 'salario_extraordinario') as extraordinario,
           (select coalesce(sum(l.monto), 0)::text from planilla.lineas_de_recibo l
              join planilla.recibos r on r.id = l.recibo_id and r.planilla_id = ${id}::uuid
             where l.novedad_id = n.id) as pagado
      from planilla.novedades n
      join planilla.trabajadores t on t.id = n.trabajador_id
      join terceros.terceros te on te.id = t.tercero_id
     where n.estado = 'vigente' and n.clase in ${clases}
       and (n.planilla_id = ${id}::uuid or (${libresDe(planilla)}))`);
  return rows;
}

/** Bajo la seguridad por empresa, localidad y grupo (RLS): quien aprueba o resuelve ve toda la planilla. */
export class ConsultasDeDiasComunesDrizzle implements ConsultasDeDiasComunes {
  anotados(planilla: PlanillaConDias): Promise<DiaAnotado[]> {
    return vigentesDe(planilla, ['dias', 'unidades']);
  }

  recargos(planilla: PlanillaConDias): Promise<DiaAnotado[]> {
    return vigentesDe(planilla, [CLASE_EN_DESCANSO]);
  }

  async recargosComoMonto(planilla: PlanillaConDias): Promise<DiaAnotado[]> {
    return (await vigentesDe(planilla, ['monto'])).filter(({ extraordinario }) => extraordinario);
  }

  async reemplazos(recargoIds: string[]): Promise<ReemplazoDelRecargo[]> {
    return transaccionEnCurso()
      .select({ comunesAnuladas: novedades.comunesAnuladas, mananaAgregadaId: novedades.mananaAgregadaId })
      .from(novedades)
      .where(inArray(novedades.id, recargoIds));
  }

  async anulados(novedadIds: string[]): Promise<DiaComunAnulado[]> {
    return transaccionEnCurso()
      .select({
        clase: novedades.clase,
        conceptoId: sql<string>`${novedades.conceptoId}`,
        cantidad: sql<string>`${novedades.cantidad}::text`,
        observaciones: novedades.observaciones,
      })
      .from(novedades)
      .where(and(inArray(novedades.id, novedadIds), eq(novedades.estado, 'anulada')))
      .orderBy(asc(novedades.creadoEn), asc(novedades.id));
  }

  async referenciaDelMinimo(trabajadorId: string, fecha: string): Promise<ReferenciaDelMinimo | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        actividad: condiciones.actividad,
        jornada: condiciones.jornada,
        departamento: localidades.departamentoCodigo,
      })
      .from(condiciones)
      .innerJoin(relacionesLaborales, conSuRelacion)
      .innerJoin(localidades, eq(localidades.id, condiciones.localidadId))
      .where(and(eq(relacionesLaborales.trabajadorId, trabajadorId), vigenteEnLaFecha(fecha)));
    return fila ?? null;
  }

  async conceptoDeJornal(): Promise<string> {
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
      select id from planilla.conceptos where clave_de_sistema = 'jornal'`);
    return rows[0]!.id;
  }

  async trabajoEn(trabajadorId: string, fecha: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ trabajo: boolean }>(sql`
      select exists (select 1 from planilla.novedades n
                      where n.trabajador_id = ${trabajadorId}::uuid and n.fecha = ${fecha}::date and n.estado = 'vigente'
                        and n.clase in ('dias', 'horas', 'horas_ordinarias', 'unidades', 'horas_en_descanso_o_asueto'))
          or exists (select 1 from planilla.asistencias_del_dia a
                       join planilla.dias_de_cuadrilla d on d.id = a.dia_id and d.estado = 'vigente'
                      where a.trabajador_id = ${trabajadorId}::uuid and d.fecha = ${fecha}::date and a.vigente
                        and a.situacion = 'presente')
          or exists (select 1 from planilla.asistentes_de_jornada a
                       join planilla.jornadas_de_cuadrilla j on j.id = a.jornada_id and j.estado = 'vigente'
                      where a.trabajador_id = ${trabajadorId}::uuid and j.fecha = ${fecha}::date and a.vigente) as trabajo`);
    return rows[0]?.trabajo === true;
  }

  async conceptoDeDescanso(): Promise<string> {
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
      select id from planilla.conceptos where clave_de_sistema = ${CONCEPTO_EN_DESCANSO}`);
    return rows[0]!.id;
  }
}
