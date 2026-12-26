import { and, asc, eq, isNotNull, isNull, notExists } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { TipoDeLaborSinEnlace } from '../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { EnlacesDeTiposDeLabor } from '../../aplicacion/puertos/labores-del-dia.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

export class EnlacesDeTiposDeLaborDrizzle implements EnlacesDeTiposDeLabor {
  sinEnlace(): Promise<TipoDeLaborSinEnlace[]> {
    const t = tiposDeLabor;
    return transaccionEnCurso()
      .select({ tipoDeLaborId: t.id, nombre: t.nombre, unidadSugerida: t.unidadSugerida })
      .from(t)
      .where(and(eq(t.activo, true), isNull(t.laborDePlanillaId)))
      .orderBy(asc(t.nombre));
  }

  async enlazados(): Promise<{ tipoDeLaborId: string; nombre: string; laborId: string }[]> {
    const t = tiposDeLabor;
    const filas = await transaccionEnCurso()
      .select({ tipoDeLaborId: t.id, nombre: t.nombre, laborId: t.laborDePlanillaId })
      .from(t)
      .where(isNotNull(t.laborDePlanillaId))
      .orderBy(asc(t.nombre));
    return filas.map((fila) => ({ ...fila, laborId: fila.laborId! }));
  }

  async enlazar(tipoDeLaborId: string, laborId: string): Promise<boolean> {
    const t = tiposDeLabor;
    const otro = alias(tiposDeLabor, 'otro');
    const tx = transaccionEnCurso();
    const enlazados = await tx
      .update(t)
      .set({ laborDePlanillaId: laborId })
      .where(
        and(
          eq(t.id, tipoDeLaborId),
          isNull(t.laborDePlanillaId),
          notExists(tx.select({ id: otro.id }).from(otro).where(eq(otro.laborDePlanillaId, laborId))),
        ),
      )
      .returning({ id: t.id });
    return enlazados.length === 1;
  }
}
