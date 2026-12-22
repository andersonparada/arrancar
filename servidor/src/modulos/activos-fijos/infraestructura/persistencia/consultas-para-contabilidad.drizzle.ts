import { and, count, eq, gt, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasParaContabilidad,
  SaldoInicialDeUnaClase,
} from '../../aplicacion/puertos/consultas-para-contabilidad.js';
import { activos } from './activos.tablas.js';
import { cierres } from './cierres.tablas.js';
import { clases } from './clases.tablas.js';
import { costos } from './costos.tablas.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';

type FilaDeSaldo = { claseId: string; nombre: string; enConstruccion: boolean; costo: string; acumulada: string };

const aSaldo = (fila: FilaDeSaldo): SaldoInicialDeUnaClase => ({
  claseId: fila.claseId,
  nombre: fila.nombre,
  enConstruccion: fila.enConstruccion,
  costoCentavos: aCentavos(fila.costo),
  acumuladaContableCentavos: aCentavos(fila.acumulada),
});

const primerDiaDelMes = (fecha: string) => `${fecha.slice(0, 7)}-01`;

/**
 * Cada activo de saldo inicial vivo a la fecha, con si seguía en construcción. La condición lleva la fecha como parámetro:
 * se calcula aquí una sola vez para poder agrupar fuera por su columna (repetida en el `group by`, PostgreSQL no la
 * reconoce como la del `select`).
 */
const saldosPorActivo = (fecha: string) =>
  transaccionEnCurso()
    .select({
      claseId: activos.claseId,
      nombre: clases.nombre,
      enConstruccion:
        sql<boolean>`(${activos.fechaDeInicioDeUso} is null or ${activos.fechaDeInicioDeUso} > ${fecha})`.as(
          'en_construccion',
        ),
      costo: saldosIniciales.costo,
      acumulada: saldosIniciales.depreciacionAcumuladaContable,
    })
    .from(saldosIniciales)
    .innerJoin(activos, eq(activos.id, saldosIniciales.activoId))
    .innerJoin(clases, eq(clases.id, activos.claseId))
    .where(
      and(
        lte(saldosIniciales.fechaDeCorte, fecha),
        or(ne(activos.estado, 'dado_de_baja'), gt(activos.fechaDeBaja, fecha)),
      ),
    )
    .as('saldos_por_activo');

/** Las lecturas que Contabilidad pide a Activos fijos; la seguridad por empresa (RLS) limita lo que se ve. */
export class ConsultasParaContabilidadDrizzle implements ConsultasParaContabilidad {
  async saldosInicialesAl(fecha: string): Promise<SaldoInicialDeUnaClase[]> {
    const porActivo = saldosPorActivo(fecha);
    const filas = await transaccionEnCurso()
      .select({
        claseId: porActivo.claseId,
        nombre: porActivo.nombre,
        enConstruccion: porActivo.enConstruccion,
        costo: sql<string>`sum(${porActivo.costo})::text`,
        acumulada: sql<string>`sum(${porActivo.acumulada})::text`,
      })
      .from(porActivo)
      .groupBy(porActivo.claseId, porActivo.nombre, porActivo.enConstruccion);
    return filas.map(aSaldo);
  }

  async hayMovimientosDespuesDeLaCarga(fecha: string): Promise<boolean> {
    const db = transaccionEnCurso();
    const [costosPosteriores] = await db
      .select({ total: count() })
      .from(costos)
      .where(and(ne(costos.origen, 'saldo_inicial'), eq(costos.estado, 'vigente'), lte(costos.fecha, fecha)));
    const [mesesCerrados] = await db
      .select({ total: count() })
      .from(cierres)
      .where(and(eq(cierres.estado, 'cerrado'), lte(cierres.periodo, primerDiaDelMes(fecha))));
    return (costosPosteriores?.total ?? 0) + (mesesCerrados?.total ?? 0) > 0;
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
