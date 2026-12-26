import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/costos-de-planilla.js';
import { costosDePlanilla } from './costos-de-planilla.tablas.js';
import { labores } from './labores.tablas.js';

type Fila = typeof costosDePlanilla.$inferSelect;

const aCargo = (fila: Fila): puertos.CostoDePlanillaGuardado => ({
  id: fila.id,
  empresaId: fila.empresaId,
  localidadId: fila.localidadId,
  cicloId: fila.cicloId,
  laborId: fila.laborId,
  laborDelDiaId: fila.laborDelDiaId,
  planillaId: fila.planillaId,
  tipo: fila.tipo,
  fechaDelHecho: fila.fechaDelHecho,
  fecha: fila.fecha,
  tratamiento: fila.tratamiento,
  salarialCentavos: aCentavos(fila.salarial),
  cargasCentavos: aCentavos(fila.cargas),
  sinIgssCentavos: aCentavos(fila.sinIgss),
  liberacionesCentavos: aCentavos(fila.liberaciones),
});

/** El cargo al que ninguna anulación le agregó su fila contraria. */
export const SIN_REVERSA = sql`not exists (select 1 from cultivos.costos_de_planilla r
  where r.planilla_id = ${costosDePlanilla}.planilla_id
    and r.labor_del_dia_id = ${costosDePlanilla}.labor_del_dia_id
    and r.labor_id is not distinct from ${costosDePlanilla}.labor_id and r.tipo = 'reversa')`;

type FilaEnVariacion = {
  cargo_id: string;
  planilla_id: string;
  labor_id: string;
  fecha: string;
  fecha_del_hecho: string;
  localidad_id: string;
  es_reversa: boolean;
  centavos: string;
};

const aEnVariacion = (fila: FilaEnVariacion): puertos.CostoEnVariacion => ({
  cargoId: fila.cargo_id,
  planillaId: fila.planilla_id,
  laborId: fila.labor_id,
  fecha: fila.fecha,
  fechaDelHecho: fila.fecha_del_hecho,
  localidadId: fila.localidad_id,
  esReversa: fila.es_reversa,
  montoCentavos: Number(fila.centavos),
});

/**
 * Los cargos que no están en el auxiliar y no tienen reversa, y las reversas sin fila en él de un cargo que sí está. Un
 * cargo y su reversa que quedaron los dos fuera suman cero y no vuelven.
 */
const consultaEnVariacion = (cicloId: string) => sql`
  with pares as (
    select c.id as cargo_id, c.planilla_id, c.labor_id, c.localidad_id, c.salarial + c.cargas - c.liberaciones as neto,
           c.fecha as fecha_del_cargo, c.fecha_del_hecho as hecho, r.fecha as fecha_de_la_reversa,
           r.tratamiento as tratamiento_de_la_reversa, r.id is not null as anulado,
           exists (select 1 from cultivos.costos_del_ciclo k
                    where k.origen = 'planilla' and k.origen_id = c.id and not k.es_reversa) as entro,
           exists (select 1 from cultivos.costos_del_ciclo k
                    where k.origen = 'planilla' and k.origen_id = c.id and k.es_reversa) as salio
      from cultivos.costos_de_planilla c
      left join cultivos.costos_de_planilla r
        on r.tipo = 'reversa' and r.planilla_id = c.planilla_id and r.labor_del_dia_id = c.labor_del_dia_id
       and r.labor_id is not distinct from c.labor_id
     where c.ciclo_id = ${cicloId}::uuid and c.tipo = 'cargo'
  )
  select cargo_id, planilla_id, labor_id, localidad_id, hecho::text as fecha_del_hecho,
         fecha_del_cargo::text as fecha, false as es_reversa, (neto * 100)::bigint::text as centavos
    from pares where not entro and not anulado and neto <> 0
  union all
  select cargo_id, planilla_id, labor_id, localidad_id, hecho::text, fecha_de_la_reversa::text, true,
         (neto * -100)::bigint::text
    from pares where entro and anulado and not salio and tratamiento_de_la_reversa = 'a_variacion' and neto <> 0
   order by fecha, cargo_id`;

export class CostosDePlanillaDrizzle implements puertos.CostosDePlanilla {
  async laboresDe(laborDelDiaIds: string[]): Promise<puertos.LaborConCosto[]> {
    if (laborDelDiaIds.length === 0) return [];
    const l = labores;
    const filas = await transaccionEnCurso()
      .select({
        id: l.id,
        laborDelDiaId: l.laborDelDiaId,
        cicloId: l.cicloId,
        localidadId: l.localidadId,
        parcelaId: l.parcelaId,
        rubroId: l.rubroId,
        jornales: l.jornales,
      })
      .from(l)
      .where(and(inArray(l.laborDelDiaId, laborDelDiaIds), eq(l.estado, 'vigente')))
      .orderBy(asc(l.id));
    return filas.map((f) => ({ ...f, laborDelDiaId: f.laborDelDiaId!, jornales: Number(f.jornales) }));
  }

  async labor(laborId: string): Promise<{ rubroId: string; parcelaId: string | null }> {
    const [fila] = await transaccionEnCurso()
      .select({ rubroId: labores.rubroId, parcelaId: labores.parcelaId })
      .from(labores)
      .where(eq(labores.id, laborId));
    return fila!;
  }

  async agregar(costo: puertos.CostoDePlanillaNuevo): Promise<string> {
    const { salarialCentavos, cargasCentavos, sinIgssCentavos, liberacionesCentavos, ...resto } = costo;
    const [fila] = await transaccionEnCurso()
      .insert(costosDePlanilla)
      .values({
        ...resto,
        salarial: deCentavos(salarialCentavos),
        cargas: deCentavos(cargasCentavos),
        sinIgss: deCentavos(sinIgssCentavos),
        liberaciones: deCentavos(liberacionesCentavos),
        // La hora de guardarlo, ya con el candado de la bolsa: con ella se sabe si un reparto lo alcanzó a llevar.
        creadoEn: sql`clock_timestamp()`,
      })
      .returning({ id: costosDePlanilla.id });
    return fila!.id;
  }

  async cargosVigentes(planillaId: string): Promise<puertos.CostoDePlanillaGuardado[]> {
    const c = costosDePlanilla;
    const filas = await transaccionEnCurso()
      .select()
      .from(c)
      .where(and(eq(c.planillaId, planillaId), eq(c.tipo, 'cargo'), SIN_REVERSA))
      .orderBy(asc(c.localidadId), asc(c.id));
    return filas.map(aCargo);
  }

  async contarCargosVigentes(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ total: number }>(
      sql`select cultivos.cargos_vigentes_de_la_planilla(${planillaId}::uuid) as total`,
    );
    return rows[0]!.total;
  }

  async estaEnElAuxiliar(cargoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ esta: boolean }>(
      sql`select exists (select 1 from cultivos.costos_del_ciclo k
            where k.origen = 'planilla' and k.origen_id = ${cargoId}::uuid and not k.es_reversa) as esta`,
    );
    return rows[0]!.esta;
  }

  async enVariacion(cicloId: string): Promise<puertos.CostoEnVariacion[]> {
    const { rows } = await transaccionEnCurso().execute<FilaEnVariacion>(consultaEnVariacion(cicloId));
    return rows.map(aEnVariacion);
  }
}
