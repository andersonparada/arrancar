import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CorreccionDeInicio, PlanillasDeLaRelacion } from '../../aplicacion/puertos/correccion-de-inicio.js';
import type { ReciboEnPlanilla, RegistrosAnteriores } from '../../dominio/correccion-de-inicio.js';
import { condiciones } from './condiciones.tablas.js';
import { declaracionesDeIgss } from './declaraciones-de-igss.tablas.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';

export class CorreccionDeInicioDrizzle implements CorreccionDeInicio {
  async preparar(relacionId: string, nueva: string): Promise<PlanillasDeLaRelacion> {
    const { rows } = await transaccionEnCurso().execute<{ recibo_en: ReciboEnPlanilla | null; cubre: boolean }>(
      sql`select recibo_en, cubre from planilla.preparar_correccion_de_inicio(${relacionId}::uuid, ${nueva}::date)`,
    );
    return { reciboEn: rows[0]?.recibo_en ?? null, cubrePeriodoAprobado: rows[0]?.cubre === true };
  }

  async registrosAntesDe(relacionId: string, fecha: string): Promise<RegistrosAnteriores> {
    const { rows } = await transaccionEnCurso().execute<{ total: number; ultima: string | null }>(
      sql`select total, ultima::text from planilla.registros_antes_de(${relacionId}::uuid, ${fecha}::date)`,
    );
    return { total: rows[0]?.total ?? 0, ultima: rows[0]?.ultima ?? null };
  }

  async fechaDeCorteDelSaldo(relacionId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ fecha: saldosIniciales.fechaDeCorte })
      .from(saldosIniciales)
      .where(eq(saldosIniciales.relacionId, relacionId));
    return fila?.fecha ?? null;
  }

  async mesesDeclarados(meses: readonly string[]): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ mes: declaracionesDeIgss.mes })
      .from(declaracionesDeIgss)
      .where(
        and(
          inArray(declaracionesDeIgss.mes, [...meses]),
          inArray(declaracionesDeIgss.estado, ['presentada', 'pagada']),
        ),
      );
    return filas.map(({ mes }) => mes).sort();
  }

  async moverCondicion(condicionId: string, vigenteDesde: string): Promise<void> {
    await transaccionEnCurso().update(condiciones).set({ vigenteDesde }).where(eq(condiciones.id, condicionId));
  }
}
