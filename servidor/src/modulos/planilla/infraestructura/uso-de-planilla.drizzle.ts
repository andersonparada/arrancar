import { and, eq, gt, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { UsoDePlanilla } from '../aplicacion/puertos/puertos-de-la-ficha.js';
import type { CasoDeEmbargoAnterior } from '../dominio/avisos-de-trabajador.js';
import { novedades } from './persistencia/novedades.tablas.js';
import { planillas } from './persistencia/planillas.tablas.js';
import { saldosIniciales } from './persistencia/saldos-iniciales.tablas.js';
import { recibos } from './persistencia/recibos.tablas.js';

/**
 * Lo que se sabe de las planillas y los recibos para cuidar las fichas. La seguridad por alcance (RLS) limita lo que se
 * ve; lo que se escape de ella lo detienen las llaves foráneas y los disparadores de la base (`0011`), que no la usan.
 */
export class UsoDePlanillaDrizzle implements UsoDePlanilla {
  async trabajadorConRecibos(trabajadorId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .where(eq(recibos.trabajadorId, trabajadorId))
      .limit(1);
    return filas.length > 0;
  }

  async trabajadorConSaldoInicial(trabajadorId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: saldosIniciales.id })
      .from(saldosIniciales)
      .where(eq(saldosIniciales.trabajadorId, trabajadorId))
      .limit(1);
    return filas.length > 0;
  }

  /**
   * Solo los casos, por una función de la base que no depende del alcance de quien mira: quien ve la ficha recibe el aviso
   * aunque el embargo viejo sea de otra localidad o de otro grupo de pago, sin cifras, juzgado ni expediente.
   */
  async embargoDeUnaRelacionAnterior(
    trabajadorId: string,
    relacionVigenteDesde: string,
  ): Promise<CasoDeEmbargoAnterior[]> {
    const { rows } = await transaccionEnCurso().execute<{ casos: CasoDeEmbargoAnterior[] | null }>(
      sql`select planilla.embargo_de_una_relacion_anterior(${trabajadorId}::uuid, ${relacionVigenteDesde}::date) as casos`,
    );
    return rows[0]?.casos ?? [];
  }

  async condicionConRecibos(condicionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .where(eq(recibos.condicionId, condicionId))
      .limit(1);
    return filas.length > 0;
  }

  async periodoAprobadoDelGrupo(grupoDePagoId: string, fecha: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: planillas.id })
      .from(planillas)
      .where(
        and(
          eq(planillas.grupoDePagoId, grupoDePagoId),
          inArray(planillas.estado, ['aprobada', 'pagada']),
          lte(planillas.desde, fecha),
          gte(planillas.hasta, fecha),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async finiquitoPagadoDe(relacionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(
        and(
          eq(recibos.relacionId, relacionId),
          eq(recibos.vigente, true),
          eq(planillas.tipo, 'finiquito'),
          inArray(planillas.estado, ['aprobada', 'pagada']),
          inArray(recibos.estadoDePago, ['pagado', 'sin_pago']),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async finiquitoVigenteDe(relacionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(
        and(
          eq(recibos.relacionId, relacionId),
          eq(recibos.vigente, true),
          eq(planillas.tipo, 'finiquito'),
          ne(planillas.estado, 'anulada'),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async trabajadoresConNovedadesDespuesDe(trabajadorIds: string[], fecha: string): Promise<string[]> {
    if (trabajadorIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .selectDistinct({ trabajadorId: novedades.trabajadorId })
      .from(novedades)
      .where(
        and(
          inArray(novedades.trabajadorId, trabajadorIds),
          eq(novedades.estado, 'vigente'),
          // Las de descuentos no traban: al terminar pasan a la fecha que les toca (§37.18).
          ne(novedades.origen, 'descuentos'),
          gt(novedades.fecha, fecha),
        ),
      );
    return filas.map(({ trabajadorId }) => trabajadorId);
  }

  async planillaPosterior(trabajadorId: string, fecha: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: recibos.id })
      .from(recibos)
      .where(and(eq(recibos.trabajadorId, trabajadorId), eq(recibos.vigente, true), gt(recibos.periodoHasta, fecha)))
      .limit(1);
    return filas.length > 0;
  }
}
