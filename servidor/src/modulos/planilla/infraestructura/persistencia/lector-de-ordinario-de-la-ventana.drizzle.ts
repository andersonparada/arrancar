import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  LectorDeOrdinarioDeLaVentana,
  OrdinarioDeLaVentana,
} from '../../aplicacion/puertos/puertos-de-descuentos-del-finiquito.js';
import { sumarDias } from '../../dominio/periodos-de-planilla.js';
import { salarioYEspecie, type LineaParaElMinimo } from '../../dominio/calculo/salario-por-jornada.js';
import { conceptos } from './conceptos.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';

/**
 * Lo ordinario que una persona devengó en los días anteriores a su fecha de fin, para el salario diario equivalente de
 * quien cobra a destajo (§37.10, corregido el 2026-12-21): de los recibos ordinarios aprobados o pagados que tocan esa
 * ventana se suman las líneas con el mismo criterio de `minimo.ts` (`salarioYEspecie`: sin séptimos, asuetos ni ventaja
 * económica; con los complementos, que son salario del día), y se devuelven los días efectivamente laborados. El tope de la especie lo pone el dominio.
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
      .select({ id: recibos.id, laborados: recibos.diasLaborados })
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
    const laborados = filas.reduce((suma, fila) => suma + Math.round(Number(fila.laborados) * 100), 0);
    const lineas = await this.lineasDe(filas.map(({ id }) => id));
    return { ...salarioYEspecie(lineas), diasTrabajados: (laborados / 100).toFixed(2) };
  }

  private async lineasDe(reciboIds: string[]): Promise<LineaParaElMinimo[]> {
    const lineas = await transaccionEnCurso()
      .select({
        tipo: lineasDeRecibo.tipo,
        origen: lineasDeRecibo.origen,
        claveDeSistema: conceptos.claveDeSistema,
        naturaleza: lineasDeRecibo.naturaleza,
        cuentaParaMinimo: lineasDeRecibo.cuentaParaMinimo,
        monto: lineasDeRecibo.monto,
      })
      .from(lineasDeRecibo)
      .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
      .where(inArray(lineasDeRecibo.reciboId, reciboIds));
    return lineas.map((linea) => ({ ...linea, monto: aCentavos(linea.monto) }));
  }
}
