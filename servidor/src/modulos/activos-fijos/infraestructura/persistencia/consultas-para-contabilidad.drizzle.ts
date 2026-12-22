import { and, count, eq, gt, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CargaInicialDeUnaClase,
  ConsultasParaContabilidad,
} from '../../aplicacion/puertos/consultas-para-contabilidad.js';
import { activos } from './activos.tablas.js';
import { cierres } from './cierres.tablas.js';
import { costos } from './costos.tablas.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';
import { tramos } from './tramos.tablas.js';

type FilaDeCarga = { claseId: string; enConstruccion: boolean; costo: string; acumulada: string };

const aCarga = (fila: FilaDeCarga): CargaInicialDeUnaClase => ({
  claseId: fila.claseId,
  enConstruccion: fila.enConstruccion,
  costoCentavos: aCentavos(fila.costo),
  acumuladaContableCentavos: aCentavos(fila.acumulada),
});

const primerDiaDelMes = (fecha: string) => `${fecha.slice(0, 7)}-01`;

/**
 * Cada activo cargado con saldo inicial a la fecha, con si seguía en construcción al corte de su carga. La condición se
 * calcula aquí una sola vez para poder agrupar fuera por su columna.
 */
const cargaPorActivo = (fecha: string) =>
  transaccionEnCurso()
    .select({
      claseId: activos.claseId,
      enConstruccion:
        sql<boolean>`(${activos.fechaDeInicioDeUso} is null or ${activos.fechaDeInicioDeUso} > ${saldosIniciales.fechaDeCorte})`.as(
          'en_construccion',
        ),
      costo: saldosIniciales.costo,
      acumulada: saldosIniciales.depreciacionAcumuladaContable,
    })
    .from(saldosIniciales)
    .innerJoin(activos, eq(activos.id, saldosIniciales.activoId))
    .where(and(eq(activos.tipoDeRegistro, 'activo'), lte(saldosIniciales.fechaDeCorte, fecha)))
    .as('carga_por_activo');

const delDiaEnGuatemala = sql`(${costos.creadoEn} at time zone 'America/Guatemala')::date`;

/**
 * El activo ya estaba dado de baja o en uso a la fecha y el costo (de compra o manual) se capitalizó después, antes de su
 * puesta en uso registrada: el que se suma a un activo que ya estaba en uso va directo a su clase y cuadra. Un terreno no
 * lleva tramos y también cuenta.
 */
const costoQueLlegaTarde = (fecha: string) =>
  and(
    eq(activos.tipoDeRegistro, 'activo'),
    eq(costos.estado, 'vigente'),
    sql`${costos.origen} in ('linea_de_compra', 'manual') and ${costos.mejoraId} is null`,
    sql`${delDiaEnGuatemala} > ${fecha}`,
    or(
      lte(activos.fechaDeBaja, fecha),
      and(
        lte(activos.fechaDeInicioDeUso, fecha),
        sql`(exists (select 1 from ${tramos} where ${tramos.activoId} = ${activos.id} and ${tramos.libro} = 'contable'
                and ${tramos.causa} = 'inicio_de_uso' and ${tramos.creadoEn} > ${costos.creadoEn})
          or not exists (select 1 from ${tramos} where ${tramos.activoId} = ${activos.id}))`,
      ),
    ),
  );

/** Las lecturas que Contabilidad pide a Activos fijos; la seguridad por empresa (RLS) limita lo que se ve. */
export class ConsultasParaContabilidadDrizzle implements ConsultasParaContabilidad {
  async cargaInicialAl(fecha: string): Promise<CargaInicialDeUnaClase[]> {
    const porActivo = cargaPorActivo(fecha);
    const filas = await transaccionEnCurso()
      .select({
        claseId: porActivo.claseId,
        enConstruccion: porActivo.enConstruccion,
        costo: sql<string>`sum(${porActivo.costo})::text`,
        acumulada: sql<string>`sum(${porActivo.acumulada})::text`,
      })
      .from(porActivo)
      .groupBy(porActivo.claseId, porActivo.enConstruccion);
    return filas.map(aCarga);
  }

  async activosConCostoPosterior(fecha: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<number>`count(distinct ${activos.id})::int` })
      .from(activos)
      .innerJoin(costos, eq(costos.activoId, activos.id))
      .where(costoQueLlegaTarde(fecha));
    return fila?.total ?? 0;
  }

  async depreciacionPendienteDelMes(fecha: string): Promise<boolean> {
    const db = transaccionEnCurso();
    const [enUso] = await db
      .select({ total: count() })
      .from(activos)
      .where(
        and(
          eq(activos.tipoDeRegistro, 'activo'),
          eq(activos.estado, 'en_uso'),
          isNotNull(activos.fechaDeInicioDeUso),
          lte(activos.fechaDeInicioDeUso, fecha),
          or(isNull(activos.fechaDeBaja), gt(activos.fechaDeBaja, fecha)),
        ),
      );
    if ((enUso?.total ?? 0) === 0) return false;
    const [cerrado] = await db
      .select({ total: count() })
      .from(cierres)
      .where(and(eq(cierres.estado, 'cerrado'), eq(cierres.periodo, primerDiaDelMes(fecha))));
    return (cerrado?.total ?? 0) === 0;
  }
}
