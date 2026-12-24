import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CierreDeDescuentos,
  DescuentoCambiado,
  RepositorioDeDescuentos,
} from '../../aplicacion/puertos/puertos-de-descuentos.js';
import type { DescuentoProgramado, DescuentoProgramadoId } from '../../dominio/descuento-programado.js';
import { mapeadorDeDescuento } from './descuento.mapeador.js';
import { descuentoCambiadoDe, type FilaDeCambio } from './fila-de-cambio-de-descuento.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

/** Una solicitud de ese tipo, sin resolver, sobre una orden de alguien con recibo en la planilla. */
async function haySolicitudPendiente(planillaId: string, tipo: 'terminar' | 'terminar_por_error'): Promise<boolean> {
  const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(sql`
    select exists (
      select 1 from planilla.autorizaciones_de_embargos a
        join planilla.descuentos_programados d on d.id = a.descuento_id
        join planilla.recibos rc on rc.trabajador_id = d.trabajador_id and rc.vigente
       where rc.planilla_id = ${planillaId}::uuid and a.tipo = ${tipo} and a.estado = 'solicitada') as hay`);
  return rows[0]?.hay === true;
}

/** La tabla tiene seguridad por empresa, localidad y grupo (RLS): ninguna consulta filtra por ellas. */
export class RepositorioDeDescuentosDrizzle implements RepositorioDeDescuentos, CierreDeDescuentos {
  async buscar(id: DescuentoProgramadoId): Promise<DescuentoProgramado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(descuentosProgramados)
      .where(eq(descuentosProgramados.id, id.valor));
    return fila ? mapeadorDeDescuento.aEntidad(fila) : null;
  }

  async bloquear(id: DescuentoProgramadoId): Promise<DescuentoProgramado | null> {
    await transaccionEnCurso()
      .select({ id: descuentosProgramados.id })
      .from(descuentosProgramados)
      .where(eq(descuentosProgramados.id, id.valor))
      .for('update');
    return this.buscar(id);
  }

  async agregar(descuento: DescuentoProgramado): Promise<void> {
    // La hora de la fila y no la de la transacción: lo importado junto conserva su orden de registro (PL-ORD).
    await transaccionEnCurso()
      .insert(descuentosProgramados)
      .values({ ...mapeadorDeDescuento.aFila(descuento), creadoEn: sql`clock_timestamp()` });
  }

  async guardar(descuento: DescuentoProgramado): Promise<void> {
    const fila = mapeadorDeDescuento.aFila(descuento);
    const { id, empresaId, estado, motivo, causaDelCierre, abonoQueCerroId, resolucionDeCierreId, ...cambios } = fila;
    // Un descuento que vuelve a vigente ya no lo cubre ninguna planilla (el check lo exige junto con el estado). La causa
    // del cierre y su resolución solo se escriben con el estado: las fija el cierre y la borra la reapertura.
    const delEstado = descuento.cambioElEstado()
      ? {
          estado,
          motivo,
          causaDelCierre,
          abonoQueCerroId,
          resolucionDeCierreId,
          ...(estado === 'vigente' ? { cubiertoEnPlanillaId: null } : {}),
        }
      : {};
    await transaccionEnCurso()
      .update(descuentosProgramados)
      .set({ ...cambios, ...delEstado })
      .where(eq(descuentosProgramados.id, descuento.id.valor));
    void id;
    void empresaId;
  }

  async terminarCubiertosPor(planillaId: string): Promise<DescuentoCambiado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeCambio>(
      sql`select * from planilla.terminar_descuentos_cubiertos(${planillaId}::uuid)`,
    );
    return rows.map(descuentoCambiadoDe);
  }

  async cambiadosTrasCalcular(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantos: string }>(
      sql`select planilla.descuentos_cambiados_tras_calcular(${planillaId}::uuid)
        + planilla.novedades_de_descuentos_sin_tomar(${planillaId}::uuid)
        + planilla.lineas_de_novedades_de_descuentos_anuladas(${planillaId}::uuid) as cuantos`,
    );
    return Number(rows[0]?.cuantos ?? 0);
  }

  async conNovedadesSinAlDia(planillaId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ trabajador_id: string }>(sql`
      select trabajador_id from planilla.novedades_de_descuentos_por_tomar(${planillaId}::uuid)
      union
      select n.trabajador_id
        from planilla.recibos r
        join planilla.lineas_de_recibo l on l.recibo_id = r.id
        join planilla.novedades n on n.id = l.novedad_id and n.origen = 'descuentos'
       where r.planilla_id = ${planillaId}::uuid and r.vigente
         and (n.estado = 'anulada' or n.planilla_id is distinct from r.planilla_id)`);
    return rows.map((fila) => fila.trabajador_id);
  }

  async cerradoPorFiniquito(descuentoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(
      sql`select planilla.cerrado_por_finiquito(${descuentoId}::uuid) as hay`,
    );
    return rows[0]?.hay === true;
  }

  async hayEnFiniquitoDe(planillaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(
      sql`select planilla.hay_descuentos_en_finiquito_de(${planillaId}::uuid) as hay`,
    );
    return rows[0]?.hay === true;
  }

  async hayReintegrosSinRespaldo(planillaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(
      sql`select planilla.hay_reintegros_sin_respaldo(${planillaId}::uuid) as hay`,
    );
    return rows[0]?.hay === true;
  }

  hayLevantamientoPorAutorizar(planillaId: string): Promise<boolean> {
    return haySolicitudPendiente(planillaId, 'terminar');
  }

  hayErrorDeRegistroPorAutorizar(planillaId: string): Promise<boolean> {
    return haySolicitudPendiente(planillaId, 'terminar_por_error');
  }

  async personasConOrdenLevantada(planillaId: string, hoy: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ nombre: string }>(sql`
      select distinct te.nombre_mostrar as nombre
        from planilla.recibos rc
        join planilla.lineas_de_recibo l on l.recibo_id = rc.id
        join planilla.descuentos_programados d on d.id = l.descuento_programado_id and d.estado = 'vigente'
        join planilla.resoluciones_de_embargos r on r.descuento_id = d.id and r.tipo = 'levantamiento'
          and r.anulada_en is null and r.deja_de_retener_desde <= ${hoy}::date
        join planilla.trabajadores t on t.id = d.trabajador_id
        join terceros.terceros te on te.id = t.tercero_id
       where rc.planilla_id = ${planillaId}::uuid and rc.vigente
       order by 1`);
    return rows.map((fila) => fila.nombre);
  }

  async personasNombradasEnOtroLevantamiento(planillaId: string, hoy: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ nombre: string }>(sql`
      select distinct te.nombre_mostrar as nombre
        from planilla.recibos rc
        join planilla.lineas_de_recibo l on l.recibo_id = rc.id
        join planilla.descuentos_programados d on d.id = l.descuento_programado_id and d.estado = 'vigente'
        join planilla.ordenes_de_la_resolucion o on o.descuento_id = d.id and not o.favorecida
        join planilla.resoluciones_de_embargos r on r.id = o.resolucion_id and r.tipo = 'levantamiento'
          and r.anulada_en is null and r.deja_de_retener_desde <= ${hoy}::date
        join planilla.trabajadores t on t.id = d.trabajador_id
        join terceros.terceros te on te.id = t.tercero_id
       where rc.planilla_id = ${planillaId}::uuid and rc.vigente
         and not exists (
           select 1 from planilla.resoluciones_de_embargos propia
            where propia.descuento_id = d.id and propia.tipo = 'levantamiento' and propia.anulada_en is null
              and propia.deja_de_retener_desde <= ${hoy}::date)
       order by 1`);
    return rows.map((fila) => fila.nombre);
  }

  async reintegrosPorPagarEnElFiniquito(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantos: string }>(
      sql`select planilla.reintegros_por_pagar_en_el_finiquito(${planillaId}::uuid) as cuantos`,
    );
    return Number(rows[0]?.cuantos ?? 0);
  }

  async personasConReintegroPorPagar(planillaId: string): Promise<{ vigentes: string[]; terminados: string[] }> {
    const { rows } = await transaccionEnCurso().execute<{ nombre: string; vigente: boolean }>(sql`
      select distinct te.nombre_mostrar as nombre, d.estado = 'vigente' as vigente
        from planilla.abonos_y_reintegros a
        join planilla.descuentos_programados d on d.id = a.descuento_id
        join planilla.recibos rc on rc.trabajador_id = d.trabajador_id and rc.planilla_id = ${planillaId}::uuid and rc.vigente
        join planilla.planillas p on p.id = rc.planilla_id and p.tipo = 'finiquito'
        join planilla.trabajadores t on t.id = d.trabajador_id
        join terceros.terceros te on te.id = t.tercero_id
       where a.estado = 'por_pagar' order by 1`);
    const de = (vigente: boolean) => rows.filter((fila) => fila.vigente === vigente).map(({ nombre }) => nombre);
    return { vigentes: de(true), terminados: de(false) };
  }

  async sobreElSaldo(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantos: string }>(
      sql`select planilla.descuentos_sobre_el_saldo(${planillaId}::uuid) as cuantos`,
    );
    return Number(rows[0]?.cuantos ?? 0);
  }

  async bloquearLosDeLaPlanilla(planillaId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`select planilla.bloquear_descuentos_de_la_planilla(${planillaId}::uuid)`);
  }

  async reabrirCubiertosPor(planillaId: string): Promise<DescuentoCambiado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeCambio>(
      sql`select * from planilla.reabrir_descuentos_cubiertos(${planillaId}::uuid)`,
    );
    return rows.map(descuentoCambiadoDe);
  }

  async causaDeLoCerradoDespuesDe(planillaId: string): Promise<'condonacion' | 'anulacion' | null> {
    const { rows } = await transaccionEnCurso().execute<{ causa: 'condonacion' | 'anulacion' | null }>(
      sql`select planilla.causa_de_lo_cerrado_despues_de(${planillaId}::uuid) as causa`,
    );
    return rows[0]?.causa ?? null;
  }
}
