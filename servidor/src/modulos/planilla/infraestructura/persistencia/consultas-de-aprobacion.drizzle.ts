import { and, count, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeAprobacion, ConteoDeHallazgos } from '../../aplicacion/puertos/puertos-de-recibos.js';
import { declaracionesDeIgss } from './declaraciones-de-igss.tablas.js';
import { pagosDeRecibos } from './pagos-de-recibos.tablas.js';
import { intervinientesDePlanilla } from './intervinientes-de-planilla.tablas.js';
import { recibos } from './recibos.tablas.js';

const conAviso = (codigo: string) => sql`${recibos.avisos} @> ${JSON.stringify([{ codigo }])}::jsonb`;

/** Lo que la aprobación pregunta de una planilla: quiénes intervinieron, qué hay que revisar y si el usuario lo ve todo. */
export class ConsultasDeAprobacionDrizzle implements ConsultasDeAprobacion {
  async intervinientes(planillaId: string): Promise<Set<string>> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ usuarioId: intervinientesDePlanilla.usuarioId })
      .from(intervinientesDePlanilla)
      .where(eq(intervinientesDePlanilla.planillaId, planillaId));
    return new Set(filas.map(({ usuarioId }) => usuarioId));
  }

  async hallazgos(planillaId: string): Promise<ConteoDeHallazgos> {
    const transaccion = transaccionEnCurso();
    const contar = async (codigo: string) => {
      const [fila] = await transaccion
        .select({ total: count() })
        .from(recibos)
        .where(sql`${recibos.planillaId} = ${planillaId} and ${conAviso(codigo)}`);
      return fila?.total ?? 0;
    };
    return {
      recibosBajoElMinimo: await contar('salario_bajo_el_minimo'),
      recibosSinDocumentoExcedido: await contar('dias_sin_dpi_excedidos'),
    };
  }

  /** Compara los recibos visibles con los que la base cuenta sin limitar por alcance (`planilla.recibos_de_la_planilla`). */
  async veTodosLosRecibos(planillaId: string): Promise<boolean> {
    const transaccion = transaccionEnCurso();
    const [visibles] = await transaccion
      .select({ total: count() })
      .from(recibos)
      .where(eq(recibos.planillaId, planillaId));
    const respuesta = await transaccion.execute<{ total: number }>(
      sql`select planilla.recibos_de_la_planilla(${planillaId}::uuid) as total`,
    );
    return (visibles?.total ?? 0) === Number(respuesta.rows[0]?.total ?? 0);
  }

  async tienePagosVigentes(planillaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(pagosDeRecibos)
      .innerJoin(recibos, eq(recibos.id, pagosDeRecibos.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), eq(pagosDeRecibos.vigente, true)));
    return (fila?.total ?? 0) > 0;
  }

  async mesDeIgssPresentado(mes: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(declaracionesDeIgss)
      .where(and(eq(declaracionesDeIgss.mes, mes), inArray(declaracionesDeIgss.estado, ['presentada', 'pagada'])));
    return (fila?.total ?? 0) > 0;
  }
}
