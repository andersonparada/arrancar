/** Lo que «Corregir el pago» y la ficha preguntan de un pago; la seguridad de la base limita lo que se ve. */
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { LigaDePago, LigasDelPago } from '../../aplicacion/puertos/puertos-de-pagos.js';
import { CLASE_EN_DESCANSO, type ClaseDeNovedad } from '../../dominio/datos-de-novedad.js';
import type { PeriodoDelRecibo } from '../../dominio/pagos/limite-del-dia-de-entrega.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { novedades } from './novedades.tablas.js';
import { pagos } from './pagos.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const CLASES_DE_LABOR: ClaseDeNovedad[] = ['dias', 'horas', 'horas_ordinarias', 'unidades', CLASE_EN_DESCANSO];

export async function anotadoEn(pagoId: string): Promise<Date> {
  const [fila] = await transaccionEnCurso()
    .select({ creadoEn: pagos.creadoEn })
    .from(pagos)
    .where(eq(pagos.id, pagoId));
  return fila!.creadoEn;
}

async function ligaDonde(condicion: ReturnType<typeof eq>): Promise<LigaDePago | null> {
  const [fila] = await transaccionEnCurso()
    .select({ id: pagos.id, numero: pagos.numero, anio: pagos.anio })
    .from(pagos)
    .where(condicion);
  return fila ?? null;
}

export async function ligasDelPago(pago: { id: string; reemplazaAId: string | null }): Promise<LigasDelPago> {
  return {
    anterior: pago.reemplazaAId ? await ligaDonde(eq(pagos.id, pago.reemplazaAId)) : null,
    posterior: await ligaDonde(eq(pagos.reemplazaAId, pago.id)),
  };
}

export async function hayIsrEn(reciboIds: readonly string[]): Promise<boolean> {
  const filas = await transaccionEnCurso()
    .select({ id: lineasDeRecibo.id })
    .from(lineasDeRecibo)
    .where(
      and(
        inArray(lineasDeRecibo.reciboId, [...reciboIds]),
        eq(lineasDeRecibo.naturaleza, 'isr'),
        ne(lineasDeRecibo.monto, '0.00'),
      ),
    )
    .limit(1);
  return filas.length > 0;
}

export async function periodosDeLosRecibos(reciboIds: readonly string[]): Promise<PeriodoDelRecibo[]> {
  if (reciboIds.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select({
      nombre: terceros.nombreMostrar,
      desde: planillas.desde,
      tipo: planillas.tipo,
      finDeLaRelacion: relacionesLaborales.fechaDeFin,
      ultimaLabor: sql<string | null>`(select max(${novedades.fecha})::text from ${novedades}
        where ${novedades.planillaId} = ${recibos.planillaId} and ${novedades.trabajadorId} = ${recibos.trabajadorId}
          and ${novedades.estado} = 'vigente' and ${inArray(novedades.clase, CLASES_DE_LABOR)})`,
    })
    .from(recibos)
    .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
    .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .leftJoin(relacionesLaborales, eq(relacionesLaborales.id, recibos.relacionId))
    .where(inArray(recibos.id, [...reciboIds]));
  return filas.map(({ tipo, finDeLaRelacion, ...resto }) => ({
    ...resto,
    finDeLaRelacion: tipo === 'finiquito' ? finDeLaRelacion : null,
  }));
}
