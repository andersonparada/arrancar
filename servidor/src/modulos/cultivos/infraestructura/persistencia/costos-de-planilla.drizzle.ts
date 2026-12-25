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
  salarialCentavos: aCentavos(fila.salarial),
  cargasCentavos: aCentavos(fila.cargas),
  sinIgssCentavos: aCentavos(fila.sinIgss),
  liberacionesCentavos: aCentavos(fila.liberaciones),
});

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
      })
      .returning({ id: costosDePlanilla.id });
    return fila!.id;
  }

  async cargosVigentes(planillaId: string): Promise<puertos.CostoDePlanillaGuardado[]> {
    const c = costosDePlanilla;
    const filas = await transaccionEnCurso()
      .select()
      .from(c)
      .where(
        and(
          eq(c.planillaId, planillaId),
          eq(c.tipo, 'cargo'),
          sql`not exists (select 1 from cultivos.costos_de_planilla r
                where r.planilla_id = ${c}.planilla_id and r.labor_del_dia_id = ${c}.labor_del_dia_id
                  and r.labor_id is not distinct from ${c}.labor_id and r.tipo = 'reversa')`,
        ),
      )
      .orderBy(asc(c.localidadId), asc(c.id));
    return filas.map(aCargo);
  }

  async contarCargosVigentes(planillaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ total: number }>(
      sql`select cultivos.cargos_vigentes_de_la_planilla(${planillaId}::uuid) as total`,
    );
    return rows[0]!.total;
  }
}
