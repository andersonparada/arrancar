import { and, asc, eq, lte, ne, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturaDelPlan } from '../../aplicacion/puertos/lecturas-del-reporte.js';
import type { RenglonDelReporte, RubroDelReporte } from '../../dominio/contra-real/entrada.js';
import { montoVigente } from './montos-de-renglones.sql.js';
import { origenesDeRubros } from './origenes.tablas.js';
import { presupuestos } from './presupuestos.tablas.js';
import { renglones } from './renglones.tablas.js';
import { rubros } from './rubros.tablas.js';

export class PlanDelReporteDrizzle implements LecturaDelPlan {
  async rubros(): Promise<RubroDelReporte[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: rubros.id,
        nombre: rubros.nombre,
        grupo: rubros.grupo,
        orden: rubros.orden,
        mide: rubros.mide,
      })
      .from(rubros)
      .orderBy(asc(rubros.orden), asc(rubros.nombre));
    const origenes = await transaccionEnCurso().select().from(origenesDeRubros);
    return filas.map((rubro) => {
      const suyos = origenes.filter((origen) => origen.rubroId === rubro.id);
      return {
        ...rubro,
        cuentaIds: suyos.flatMap((origen) => origen.cuentaId ?? []),
        conceptoIds: suyos.flatMap((origen) => origen.conceptoId ?? []),
      };
    });
  }

  async renglones(presupuestoId: string): Promise<RenglonDelReporte[]> {
    const filas = await transaccionEnCurso()
      .select({ rubroId: renglones.rubroId, mes: renglones.mes, original: renglones.montoOriginal, montoVigente })
      .from(renglones)
      .where(eq(renglones.presupuestoId, presupuestoId));
    return filas.map(({ rubroId, mes, original, montoVigente: vigente }) => ({
      rubroId,
      mes,
      originalCentavos: aCentavos(original),
      vigenteCentavos: aCentavos(vigente),
    }));
  }

  async principalDel(mes: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: presupuestos.id })
      .from(presupuestos)
      .where(
        and(
          eq(presupuestos.esPrincipal, true),
          ne(presupuestos.estado, 'borrador'),
          lte(presupuestos.mesInicial, mes),
          sql`${presupuestos.mesInicial} + make_interval(months => ${presupuestos.meses}) > ${mes}::date`,
        ),
      );
    return fila?.id ?? null;
  }
}
