import { and, asc, count, eq, exists, gte, inArray, lt, max, ne, notExists, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDelCuadre, ResumenDeLaCarga } from '../../aplicacion/puertos/puertos-del-cuadre.js';
import type {
  DocumentoSinDte,
  DteConDocumento,
  DteDelCuadre,
  SeccionDelCuadre,
} from '../../dominio/cuadre/cuadre-del-periodo.js';
import { sumarMeses } from '../../dominio/fechas-del-libro.js';
import { documentos } from './documentos.tablas.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';
import { lotesDeDte } from './lotes-de-dte.tablas.js';

/** Las filas que se muestran por lista; el total real viaja aparte. */
export const FILAS_POR_LISTA_DEL_CUADRE = 500;

/** El día en que se subió el archivo, en hora de Guatemala. */
const diaDeLaImportacion = sql<string>`to_char(${max(lotesDeDte.creadoEn)} at time zone 'America/Guatemala', 'YYYY-MM-DD')`;

const delMes = (periodo: string) =>
  and(gte(dteEmitidos.fechaEmision, periodo), lt(dteEmitidos.fechaEmision, sumarMeses(periodo, 1)));

const totalDeLaLista = sql<number>`count(*) over ()`.mapWith(Number);

const columnasDelDte = {
  id: dteEmitidos.id,
  autorizacionFel: dteEmitidos.autorizacionFel,
  tipoDte: dteEmitidos.tipoDte,
  serie: dteEmitidos.serie,
  numero: dteEmitidos.numero,
  fechaEmision: dteEmitidos.fechaEmision,
  nombreReceptor: dteEmitidos.nombreReceptor,
  total: dteEmitidos.total,
  iva: dteEmitidos.iva,
  estado: dteEmitidos.estado,
  motivoDeDescarte: dteEmitidos.motivoDeDescarte,
  motivoDeBloqueo: dteEmitidos.motivoDeBloqueo,
  anuladoEnLaSatEl: dteEmitidos.anuladoEnLaSatEl,
};

const columnasDelDocumento = {
  id: documentos.id,
  tipo: documentos.tipo,
  tipoDte: documentos.tipoDte,
  serie: documentos.serie,
  numero: documentos.numero,
  fechaEmision: documentos.fechaEmision,
  nombreReceptor: documentos.nombreReceptor,
  total: documentos.total,
  iva: documentos.iva,
};

const enCentavos = <T extends { total: string; iva: string }>(fila: T) => ({
  ...fila,
  total: aCentavos(fila.total),
  iva: aCentavos(fila.iva),
});

const aSeccion = <F, T>(filas: Array<F & { cantidad: number }>, convertir: (fila: F) => T): SeccionDelCuadre<T> => ({
  filas: filas.map(({ cantidad: _, ...fila }) => convertir(fila as F)),
  total: filas[0]?.cantidad ?? 0,
});

/** Una fila de la bandeja con la misma autorización FEL que el documento de la consulta de afuera. */
const autorizacionEnLaBandeja = () =>
  transaccionEnCurso()
    .select({ uno: sql`1` })
    .from(dteEmitidos)
    .where(
      and(eq(dteEmitidos.empresaId, documentos.empresaId), eq(dteEmitidos.autorizacionFel, documentos.autorizacionFel)),
    );

/** Un documento anulado en el libro que es el registro del DTE de la consulta de afuera (la SAT lo tiene vigente). */
const registradoYAnuladoEnElLibro = () =>
  exists(
    transaccionEnCurso()
      .select({ uno: sql`1` })
      .from(documentos)
      .where(
        and(
          eq(documentos.id, dteEmitidos.documentoId),
          eq(documentos.empresaId, dteEmitidos.empresaId),
          eq(documentos.estado, 'anulado'),
        ),
      ),
  );

/** El cuadre SAT contra libro: compara la bandeja de DTE emitidos con los documentos del mes. RLS limita a la empresa. */
export class ConsultasDelCuadreDrizzle implements ConsultasDelCuadre {
  async resumenDeLaCarga(periodo: string): Promise<ResumenDeLaCarga> {
    const [fila] = await transaccionEnCurso()
      .select({ dteDelMes: count(), ultimaImportacion: diaDeLaImportacion })
      .from(dteEmitidos)
      .innerJoin(lotesDeDte, eq(lotesDeDte.id, dteEmitidos.loteId))
      .where(delMes(periodo));
    return { dteDelMes: fila?.dteDelMes ?? 0, ultimaImportacion: fila?.ultimaImportacion ?? null };
  }

  async sinRegistrar(periodo: string): Promise<SeccionDelCuadre<DteDelCuadre>> {
    const filas = await transaccionEnCurso()
      .select({ ...columnasDelDte, cantidad: totalDeLaLista })
      .from(dteEmitidos)
      .where(
        and(
          delMes(periodo),
          eq(dteEmitidos.estadoSat, 'vigente'),
          or(inArray(dteEmitidos.estado, ['pendiente', 'descartado']), registradoYAnuladoEnElLibro()),
        ),
      )
      .orderBy(asc(dteEmitidos.fechaEmision), asc(dteEmitidos.tipoDte), asc(dteEmitidos.serie), asc(dteEmitidos.numero))
      .limit(FILAS_POR_LISTA_DEL_CUADRE);
    return aSeccion(filas, enCentavos);
  }

  anuladosEnLaSat(periodo: string): Promise<SeccionDelCuadre<DteConDocumento>> {
    return this.conDocumento(and(eq(dteEmitidos.estadoSat, 'anulado'), eq(documentos.estado, 'vigente')), periodo);
  }

  montosDistintos(periodo: string): Promise<SeccionDelCuadre<DteConDocumento>> {
    const distintos = sql`(${documentos.total} <> ${dteEmitidos.total} or ${documentos.iva} <> ${dteEmitidos.iva})`;
    return this.conDocumento(
      and(eq(dteEmitidos.estadoSat, 'vigente'), eq(documentos.estado, 'vigente'), distintos),
      periodo,
    );
  }

  async documentosSinDte(periodo: string): Promise<SeccionDelCuadre<DocumentoSinDte>> {
    const filas = await transaccionEnCurso()
      .select({
        ...columnasDelDocumento,
        cantidad: totalDeLaLista,
      })
      .from(documentos)
      .where(
        and(
          eq(documentos.periodo, periodo),
          eq(documentos.estado, 'vigente'),
          // La bandeja solo recibe quetzales: un DTE en moneda extranjera no se puede comparar (revisar con el primer cliente).
          eq(documentos.moneda, 'GTQ'),
          sql`${documentos.autorizacionFel} is not null`,
          ne(documentos.tipo, 'factura_especial_recibida'),
          notExists(autorizacionEnLaBandeja()),
        ),
      )
      .orderBy(asc(documentos.fechaEmision), asc(documentos.serie), asc(documentos.numero))
      .limit(FILAS_POR_LISTA_DEL_CUADRE);
    return aSeccion(filas, enCentavos);
  }

  private async conDocumento(condicion: SQL | undefined, periodo: string): Promise<SeccionDelCuadre<DteConDocumento>> {
    const filas = await transaccionEnCurso()
      .select({
        ...columnasDelDte,
        documentoId: documentos.id,
        totalDelLibro: documentos.total,
        ivaDelLibro: documentos.iva,
        cantidad: totalDeLaLista,
      })
      .from(dteEmitidos)
      .innerJoin(
        documentos,
        and(eq(documentos.id, dteEmitidos.documentoId), eq(documentos.empresaId, dteEmitidos.empresaId)),
      )
      .where(and(delMes(periodo), condicion))
      .orderBy(asc(dteEmitidos.fechaEmision), asc(dteEmitidos.tipoDte), asc(dteEmitidos.serie), asc(dteEmitidos.numero))
      .limit(FILAS_POR_LISTA_DEL_CUADRE);
    return aSeccion(filas, (fila) => ({
      ...enCentavos(fila),
      totalDelLibro: aCentavos(fila.totalDelLibro),
      ivaDelLibro: aCentavos(fila.ivaDelLibro),
    }));
  }
}
