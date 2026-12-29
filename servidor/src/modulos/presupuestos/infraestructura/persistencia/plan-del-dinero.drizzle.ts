import { and, asc, eq, gte, lt, ne } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturaDelPlanDeDinero } from '../../aplicacion/puertos/lecturas-del-dinero.js';
import type { AjusteDeImpuesto, SeguimientoGuardado } from '../../dominio/dinero/entrada.js';
import type { RenglonPrevisto, RubroDelDinero } from '../../dominio/dinero/previsto.js';
import { ajustesDeImpuestos } from './ajustes-de-impuestos.tablas.js';
import { montoVigente } from './montos-de-renglones.sql.js';
import { origenesDeRubros } from './origenes.tablas.js';
import { presupuestos } from './presupuestos.tablas.js';
import { renglones } from './renglones.tablas.js';
import { rubros } from './rubros.tablas.js';
import { seguimientos } from './seguimientos.tablas.js';

export class PlanDelDineroDrizzle implements LecturaDelPlanDeDinero {
  async rubros(): Promise<RubroDelDinero[]> {
    const filas = await transaccionEnCurso().select().from(rubros).orderBy(asc(rubros.orden), asc(rubros.nombre));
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

  async renglones(antesDe: string): Promise<RenglonPrevisto[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: renglones.id,
        rubroId: renglones.rubroId,
        mes: renglones.mes,
        mesesParaPagar: renglones.mesesParaPagar,
        monto: montoVigente,
      })
      .from(renglones)
      .innerJoin(presupuestos, eq(presupuestos.id, renglones.presupuestoId))
      .where(and(eq(presupuestos.esPrincipal, true), ne(presupuestos.estado, 'borrador'), lt(renglones.mes, antesDe)))
      .orderBy(asc(renglones.mes), asc(renglones.id));
    return filas.map(({ monto, ...renglon }) => ({ ...renglon, centavos: aCentavos(monto) }));
  }

  async seguimientos(): Promise<SeguimientoGuardado[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(seguimientos)
      .where(eq(seguimientos.vigente, true))
      .orderBy(asc(seguimientos.creadoEn), asc(seguimientos.id));
    return filas.map(({ id, renglonId, accion, monto, mesOrigen, mesNuevo }) => ({
      id,
      renglonId,
      accion,
      centavos: aCentavos(monto),
      mesOrigen,
      mesNuevo,
    }));
  }

  async ajustes(desdeElMes: string): Promise<AjusteDeImpuesto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(ajustesDeImpuestos)
      .where(gte(ajustesDeImpuestos.mes, desdeElMes));
    return filas.map(({ mes, clase, monto, motivo }) => ({ mes, clase, centavos: aCentavos(monto), motivo }));
  }
}
