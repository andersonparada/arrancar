import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasParaCostear, CostosParaCosechar } from '../../aplicacion/puertos/cosechas.js';
import { cosechas } from './cosechas.tablas.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { renglonesDeCosecha } from './renglones-de-cosecha.tablas.js';
import { renglonesDePresupuesto } from './presupuesto.tablas.js';

const enCentavos = sql<string>`coalesce(sum(round(${costosDelCiclo.monto} * 100)), 0)`;

/** Lo que el ciclo lleva a la fecha de una cosecha o de una pérdida, para costearla (`diseno-cultivos.md` §3.6). */
export class ConsultasParaCostearDrizzle implements ConsultasParaCostear {
  async aLaFecha(cicloId: string, fecha: string): Promise<CostosParaCosechar> {
    const [auxiliar] = await this.auxiliar(cicloId, fecha);
    const [presupuesto] = await this.presupuesto(cicloId, fecha);
    const saldoTotal = await this.saldoTotal(cicloId);
    return {
      // Una fecha anterior a otra cosecha o pérdida no puede absorber más de lo que hoy queda en proceso.
      saldoCentavos: Math.min(Number(auxiliar?.saldo), saldoTotal),
      costoRealCentavos: Number(auxiliar?.costoReal),
      presupuestoTotalCentavos: Number(presupuesto?.total),
      presupuestoPosteriorCentavos: Number(presupuesto?.posterior),
      cosechadoQueCuenta: await this.cosechadoQueCuenta(cicloId),
    };
  }

  /** El saldo (todas las filas hasta la fecha) y el costo real (solo los cargos). */
  private auxiliar(cicloId: string, fecha: string) {
    const cargos = inArray(costosDelCiclo.origen, [...ORIGENES_DE_CARGO]);
    return transaccionEnCurso()
      .select({
        saldo: enCentavos,
        costoReal: sql<string>`coalesce(sum(round(${costosDelCiclo.monto} * 100)) filter (where ${cargos}), 0)`,
      })
      .from(costosDelCiclo)
      .where(and(eq(costosDelCiclo.cicloId, cicloId), sql`${costosDelCiclo.fecha} <= ${fecha}`));
  }

  /** Lo que queda hoy en proceso: todas las filas del auxiliar, sin importar su fecha. */
  private async saldoTotal(cicloId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ saldo: enCentavos })
      .from(costosDelCiclo)
      .where(eq(costosDelCiclo.cicloId, cicloId));
    return Number(fila?.saldo);
  }

  /** El presupuesto del ciclo y el de los meses que empiezan después de la fecha. */
  private presupuesto(cicloId: string, fecha: string) {
    const monto = sql`round(${renglonesDePresupuesto.monto} * 100)`;
    return transaccionEnCurso()
      .select({
        total: sql<string>`coalesce(sum(${monto}), 0)`,
        posterior: sql<string>`coalesce(sum(${monto}) filter (where ${renglonesDePresupuesto.mes} > ${fecha}), 0)`,
      })
      .from(renglonesDePresupuesto)
      .where(eq(renglonesDePresupuesto.cicloId, cicloId));
  }

  /** Lo cosechado y vigente que cuenta en la producción, en la unidad base, con cuatro decimales. */
  private async cosechadoQueCuenta(cicloId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: sql<string>`coalesce(sum(${renglonesDeCosecha.cantidad}), 0)::numeric(14,4)::text` })
      .from(renglonesDeCosecha)
      .innerJoin(cosechas, eq(cosechas.id, renglonesDeCosecha.cosechaId))
      .where(
        and(
          eq(cosechas.cicloId, cicloId),
          eq(cosechas.estado, 'vigente'),
          eq(renglonesDeCosecha.cuentaEnProduccion, true),
        ),
      );
    return fila?.cantidad ?? '0.0000';
  }
}
