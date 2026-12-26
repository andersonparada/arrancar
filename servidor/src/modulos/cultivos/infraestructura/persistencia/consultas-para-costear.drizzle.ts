import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CoproductoDelCiclo,
  ConsultasParaCostear,
  CostosParaCosechar,
  ValorCosechado,
} from '../../aplicacion/puertos/cosechas.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { fechaParaSaldosSql } from './fecha-para-saldos.sql.js';
import { renglonesDePresupuesto } from './presupuesto.tablas.js';
import { produccionesEsperadas } from './producciones-esperadas.tablas.js';

const enCentavos = sql<string>`coalesce(sum(round(${costosDelCiclo.monto} * 100)), 0)`;

/**
 * Para costear, lo anulado vale cero en todo corte: una reversa cuenta en la fecha contable de su cargo, no en la de la
 * anulación. Los saldos contables (informes y cuadre) sí cuentan cada fila en su fecha.
 */
const fechaParaCostear = sql`coalesce((
  select original.fecha from cultivos.costos_del_ciclo original
   where ${costosDelCiclo}.es_reversa and not original.es_reversa
     and original.ciclo_id = ${costosDelCiclo}.ciclo_id and original.origen = ${costosDelCiclo}.origen
     and original.origen_id = ${costosDelCiclo}.origen_id), ${costosDelCiclo}.fecha)`;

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

  async coproductosDelCiclo(cicloId: string): Promise<CoproductoDelCiclo[]> {
    const esperadas = await transaccionEnCurso()
      .select({ articuloId: produccionesEsperadas.articuloId, cantidad: produccionesEsperadas.cantidad })
      .from(produccionesEsperadas)
      .where(eq(produccionesEsperadas.cicloId, cicloId));
    const resultado = await transaccionEnCurso().execute(
      sql`select articulo_id::text, cantidad::text from cultivos.cosechado_de_coproductos_del_ciclo(${cicloId}::uuid)`,
    );
    const cosechados = resultado.rows as Array<{ articulo_id: string; cantidad: string }>;
    const articulos = new Set([...esperadas.map((e) => e.articuloId), ...cosechados.map((c) => c.articulo_id)]);
    return [...articulos].map((articuloId) => ({
      articuloId,
      esperado: esperadas.find((e) => e.articuloId === articuloId)?.cantidad ?? null,
      cosechado: cosechados.find((c) => c.articulo_id === articuloId)?.cantidad ?? '0.0000',
    }));
  }

  async valorCosechado(cicloId: string): Promise<ValorCosechado> {
    const resultado = await transaccionEnCurso().execute(
      sql`select total_centavos::text, subproductos_centavos::text from cultivos.valor_cosechado_del_ciclo(${cicloId}::uuid)`,
    );
    const fila = resultado.rows[0] as { total_centavos: string; subproductos_centavos: string } | undefined;
    return {
      totalCentavos: Number(fila?.total_centavos ?? 0),
      subproductosCentavos: Number(fila?.subproductos_centavos ?? 0),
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
      .where(
        and(
          eq(costosDelCiclo.cicloId, cicloId),
          sql`${fechaParaSaldosSql(fechaParaCostear, costosDelCiclo.fechaDelHecho)} <= ${fecha}`,
        ),
      );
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

  /** Lo cosechado y vigente que cuenta en la producción, en la unidad base, sin el alcance de bodegas de quien registra. */
  private async cosechadoQueCuenta(cicloId: string): Promise<string> {
    const resultado = await transaccionEnCurso().execute(
      sql`select cultivos.cosechado_del_ciclo(${cicloId}::uuid)::text as cantidad`,
    );
    return (resultado.rows[0] as { cantidad: string } | undefined)?.cantidad ?? '0.0000';
  }
}
