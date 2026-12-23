import { and, between, count, eq, gt, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  BajasConDepreciacion,
  CargaInicialDeUnaClase,
  ConsultasParaContabilidad,
  CostosPosteriores,
} from '../../aplicacion/puertos/consultas-para-contabilidad.js';
import { calcularCierre } from '../../dominio/depreciacion/cierre-del-mes.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { activos } from './activos.tablas.js';
import { bajas } from './bajas.tablas.js';
import { cierres } from './cierres.tablas.js';
import { ConsultasDeCierreDrizzle } from './consultas-de-cierre.drizzle.js';
import { costos } from './costos.tablas.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';
import { diaDeGuatemala } from './sql-de-lineas.js';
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
    sql`${diaDeGuatemala(costos.creadoEn)} > ${fecha}`,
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

  async activosConCostoPosterior({
    fecha,
    fechaDeInicio,
  }: {
    fecha: string;
    fechaDeInicio: string | null;
  }): Promise<CostosPosteriores> {
    const enLaPuente = sql`coalesce(${lineasDeDocumento.esActivoFijo}
      and greatest(${documentos.fechaEmision}, ${fechaDeInicio}::date) <= ${fecha}::date, false)`;
    const [fila] = await transaccionEnCurso()
      .select({
        yaEnLaPuente: sql<number>`count(distinct ${activos.id}) filter (where ${enLaPuente})::int`,
        fueraDeLaPuente: sql<number>`count(distinct ${activos.id}) filter (where not ${enLaPuente})::int`,
      })
      .from(activos)
      .innerJoin(costos, eq(costos.activoId, activos.id))
      .leftJoin(lineasDeDocumento, eq(lineasDeDocumento.id, costos.lineaDeDocumentoId))
      .leftJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .where(costoQueLlegaTarde(fecha));
    return fila ?? { yaEnLaPuente: 0, fueraDeLaPuente: 0 };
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

  /** Un mes cerrado lo dicen sus cuotas; uno abierto, el mismo cálculo que hará su cierre. */
  async hayDepreciacionDelMes(periodo: string): Promise<boolean> {
    const delCierre = new ConsultasDeCierreDrizzle();
    if ((await delCierre.totalesPorClase(periodo)).some((clase) => clase.contableCentavos > 0)) return true;
    const { cuotas } = calcularCierre(periodo, await delCierre.activosParaCerrar(periodo));
    return cuotas.some((cuota) => cuota.libro === 'contable');
  }

  async bajasConDepreciacion({ desde, hasta }: { desde: string; hasta: string }): Promise<BajasConDepreciacion> {
    const [fila] = await transaccionEnCurso()
      .select({
        cantidad: sql<number>`count(*)::int`,
        cuota: sql<string>`coalesce(sum(${bajas.cuotaDelMesContable}), 0)::text`,
      })
      .from(bajas)
      .innerJoin(activos, eq(activos.id, bajas.activoId))
      .where(
        and(
          eq(activos.tipoDeRegistro, 'activo'),
          eq(bajas.estado, 'vigente'),
          between(bajas.fecha, desde, hasta),
          gt(bajas.cuotaDelMesContable, '0'),
        ),
      );
    return { cantidad: fila?.cantidad ?? 0, cuotaCentavos: aCentavos(fila?.cuota ?? '0') };
  }
}
