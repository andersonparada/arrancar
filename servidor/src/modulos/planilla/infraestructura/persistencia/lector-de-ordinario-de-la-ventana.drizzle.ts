import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  LectorDeOrdinarioDeLaVentana,
  OrdinarioDeLaVentana,
} from '../../aplicacion/puertos/puertos-de-descuentos-del-finiquito.js';
import { sumarDias } from '../../dominio/periodos-de-planilla.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';

/**
 * Lo ordinario que una persona devengó en los días anteriores a su fecha de fin: la base ordinaria (sin horas extra,
 * bonificación incentivo ni séptimos) y los días efectivamente laborados de los recibos ordinarios aprobados o pagados
 * que tocan esa ventana (§37.10, decisión 3 del 2026-12-21). De ahí sale el salario diario equivalente de quien cobra a destajo.
 */
export class LectorDeOrdinarioDeLaVentanaDrizzle implements LectorDeOrdinarioDeLaVentana {
  async de(
    personas: readonly { trabajadorId: string; fechaDeFin: string }[],
    dias: number,
  ): Promise<Map<string, OrdinarioDeLaVentana>> {
    const resultado = new Map<string, OrdinarioDeLaVentana>();
    for (const { trabajadorId, fechaDeFin } of personas) {
      const ventana = await this.deLaPersona(trabajadorId, fechaDeFin, dias);
      if (ventana !== null) resultado.set(trabajadorId, ventana);
    }
    return resultado;
  }

  private async deLaPersona(trabajadorId: string, fechaDeFin: string, dias: number) {
    const filas = await transaccionEnCurso()
      .select({ base: recibos.baseOrdinaria, laborados: recibos.diasLaborados })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(
        and(
          eq(recibos.trabajadorId, trabajadorId),
          eq(recibos.vigente, true),
          eq(recibos.tipoDePlanilla, 'ordinaria'),
          inArray(planillas.estado, ['aprobada', 'pagada']),
          lte(recibos.periodoDesde, fechaDeFin),
          gte(recibos.periodoHasta, sumarDias(fechaDeFin, 1 - dias)),
        ),
      );
    if (filas.length === 0) return null;
    const centavos = filas.reduce((suma, fila) => suma + aCentavos(fila.base), 0);
    const laborados = filas.reduce((suma, fila) => suma + Math.round(Number(fila.laborados) * 100), 0);
    return { centavos, diasTrabajados: (laborados / 100).toFixed(2) };
  }
}
