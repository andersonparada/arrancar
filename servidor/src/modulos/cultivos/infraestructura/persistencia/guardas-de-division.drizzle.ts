import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FilaNuevaDelAuxiliar } from '../../aplicacion/puertos/labores.js';
import { MovimientoAnteriorALaDivision, RubroDelOrigenNegativo } from '../../dominio/errores-de-divisiones.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { divisionesDeCiclo } from './divisiones-de-ciclo.tablas.js';

/**
 * Lo que protege una fila nueva del auxiliar cuando el ciclo es parte de una división vigente (`diseno-cultivos.md`
 * §22.3): el ciclo nuevo no acepta fechas de antes de su división, y el origen no queda con un rubro negativo.
 * Las filas del traslado (la propia división y su anulación) no pasan por aquí.
 */
export class GuardasDeDivision {
  async comprobar(fila: FilaNuevaDelAuxiliar): Promise<void> {
    if (fila.origen === 'traslado_entre_ciclos') return;
    await this.exigirDespuesDeLaDivision(fila);
    await this.exigirRubroSinNegativo(fila);
  }

  private async exigirDespuesDeLaDivision(fila: FilaNuevaDelAuxiliar): Promise<void> {
    const [division] = await transaccionEnCurso()
      .select({ fecha: divisionesDeCiclo.fecha })
      .from(divisionesDeCiclo)
      .where(and(eq(divisionesDeCiclo.cicloNuevoId, fila.cicloId), eq(divisionesDeCiclo.estado, 'vigente')));
    if (division && fila.fecha < division.fecha) throw new MovimientoAnteriorALaDivision(division.fecha);
  }

  /** Solo un cargo que resta (anulación) puede dejar el rubro del origen en negativo. */
  private async exigirRubroSinNegativo(fila: FilaNuevaDelAuxiliar): Promise<void> {
    const cargos: readonly string[] = ORIGENES_DE_CARGO;
    if (fila.montoCentavos >= 0 || fila.rubroId === null || !cargos.includes(fila.origen)) return;
    if (!(await this.esOrigenDeDivision(fila.cicloId))) return;
    const [saldo] = await transaccionEnCurso()
      .select({ centavos: sql<string>`coalesce(sum(round(${costosDelCiclo.monto} * 100)), 0)` })
      .from(costosDelCiclo)
      .where(
        and(
          eq(costosDelCiclo.cicloId, fila.cicloId),
          eq(costosDelCiclo.rubroId, fila.rubroId),
          inArray(costosDelCiclo.origen, [...ORIGENES_DE_CARGO]),
          isNotNull(costosDelCiclo.rubroId),
        ),
      );
    if (Number(saldo?.centavos ?? 0) + fila.montoCentavos < 0) throw new RubroDelOrigenNegativo();
  }

  private async esOrigenDeDivision(cicloId: string): Promise<boolean> {
    const [division] = await transaccionEnCurso()
      .select({ id: divisionesDeCiclo.id })
      .from(divisionesDeCiclo)
      .where(and(eq(divisionesDeCiclo.cicloDeOrigenId, cicloId), eq(divisionesDeCiclo.estado, 'vigente')))
      .limit(1);
    return division !== undefined;
  }
}
