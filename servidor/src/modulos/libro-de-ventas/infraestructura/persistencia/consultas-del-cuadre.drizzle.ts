import { and, asc, count, eq, gte, inArray, lt, max, ne, not, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDelCuadre, ResumenDeLaCarga } from '../../aplicacion/puertos/puertos-del-cuadre.js';
import type {
  DocumentoSinDte,
  DteConDocumento,
  DteSinRegistrar,
  SeccionDelCuadre,
} from '../../dominio/cuadre/cuadre-del-periodo.js';
import { sumarMeses } from '../../dominio/fechas-del-libro.js';
import { aSeccion, enCentavos, FILAS_POR_LISTA_DEL_CUADRE, totalDeLaLista } from './cuadre-comun.drizzle.js';
import { documentosSinDte } from './documentos-sin-dte.drizzle.js';
import { documentos } from './documentos.tablas.js';
import { facturasDeOtroMes } from './facturas-de-otro-mes.drizzle.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';
import { lotesDeDte } from './lotes-de-dte.tablas.js';

/** El día en que se subió el archivo, en hora de Guatemala. */
const diaDeLaImportacion = sql<string>`to_char(${max(lotesDeDte.creadoEn)} at time zone 'America/Guatemala', 'YYYY-MM-DD')`;

const delMes = (periodo: string) =>
  and(gte(dteEmitidos.fechaEmision, periodo), lt(dteEmitidos.fechaEmision, sumarMeses(periodo, 1)));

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

/** Cómo está el DTE frente al libro: sin registrar, con su registro anulado o registrado en el libro de otro mes. */
const razonDeSinRegistrar = sql<DteSinRegistrar['razon']>`case
  when ${dteEmitidos.estado} in ('pendiente', 'descartado') then 'por_registrar'
  when ${documentos.estado} = 'anulado' then 'anulado_en_el_libro'
  else 'en_otro_periodo' end`;

/** Pendiente o descartado; o registrado en un documento anulado o de un período distinto al mes del DTE. */
const sinRegistrarEnElMes = (periodo: string) =>
  or(
    inArray(dteEmitidos.estado, ['pendiente', 'descartado']),
    and(eq(dteEmitidos.estado, 'registrado'), or(eq(documentos.estado, 'anulado'), ne(documentos.periodo, periodo))),
  );

/**
 * La fila que no falta registrar, explicada por un documento vigente: la rechazada que se sustituyó en otro mes, o la
 * factura de este mes cuyo IVA es de uno anterior. Con montos distintos la explica solo si está enlazada a él, porque entonces sale
 * en «montos distintos».
 */
const explicadaPorOtroMes = (periodo: string) =>
  sql`exists (select 1 from ${documentos} o where o.empresa_id = ${dteEmitidos.empresaId} and o.estado = 'vigente' and (
    (o.autorizacion_fel = ${dteEmitidos.autorizacionFel} and o.sustituta_autorizacion_fel is not null)
    or (o.periodo < ${periodo}::date
      and ${dteEmitidos.autorizacionFel} in (o.autorizacion_fel, o.sustituta_autorizacion_fel)
      and (o.id = ${dteEmitidos.documentoId} or (o.total = ${dteEmitidos.total} and o.iva = ${dteEmitidos.iva})))))`;

/** El documento es del libro del mes, o de uno anterior y este DTE es la factura que vale por él. */
const comparableEnElMes = (periodo: string) =>
  or(
    eq(documentos.periodo, periodo),
    and(
      lt(documentos.periodo, periodo),
      sql`${dteEmitidos.autorizacionFel} = coalesce(${documentos.sustitutaAutorizacionFel}, ${documentos.autorizacionFel})`,
    ),
  );

/** Los DTE vigentes del mes que ni el libro ni las líneas de otro mes explican. */
const faltaRegistrar = (periodo: string) =>
  and(
    delMes(periodo),
    eq(dteEmitidos.estadoSat, 'vigente'),
    sinRegistrarEnElMes(periodo),
    not(explicadaPorOtroMes(periodo)),
  );

/** El cuadre SAT contra libro: compara la bandeja de DTE emitidos con los documentos del mes. RLS limita a la empresa. */
export class ConsultasDelCuadreDrizzle implements ConsultasDelCuadre {
  facturasDeOtroMes(periodo: string) {
    return facturasDeOtroMes(periodo);
  }

  async resumenDeLaCarga(periodo: string): Promise<ResumenDeLaCarga> {
    const [fila] = await transaccionEnCurso()
      .select({ dteDelMes: count(), ultimaImportacion: diaDeLaImportacion })
      .from(dteEmitidos)
      .innerJoin(lotesDeDte, eq(lotesDeDte.id, dteEmitidos.loteId))
      .where(delMes(periodo));
    return { dteDelMes: fila?.dteDelMes ?? 0, ultimaImportacion: fila?.ultimaImportacion ?? null };
  }

  async sinRegistrar(periodo: string): Promise<SeccionDelCuadre<DteSinRegistrar>> {
    const filas = await transaccionEnCurso()
      .select({
        ...columnasDelDte,
        razon: razonDeSinRegistrar,
        documentoId: documentos.id,
        periodoDelLibro: documentos.periodo,
        cantidad: totalDeLaLista,
      })
      .from(dteEmitidos)
      .leftJoin(
        documentos,
        and(eq(documentos.id, dteEmitidos.documentoId), eq(documentos.empresaId, dteEmitidos.empresaId)),
      )
      .where(faltaRegistrar(periodo))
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
      and(
        eq(dteEmitidos.estadoSat, 'vigente'),
        eq(documentos.estado, 'vigente'),
        comparableEnElMes(periodo),
        distintos,
      ),
      periodo,
    );
  }

  documentosSinDte(periodo: string): Promise<SeccionDelCuadre<DocumentoSinDte>> {
    return documentosSinDte(periodo);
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
