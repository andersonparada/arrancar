import { and, asc, count, eq, gte, inArray, isNull, lt, max, ne, not, notExists, or, sql, type SQL } from 'drizzle-orm';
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
import { documentos } from './documentos.tablas.js';
import { facturasDeOtroMes } from './facturas-de-otro-mes.drizzle.js';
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
 * La fila que las líneas informativas ya explican: la rechazada que se sustituyó en otro mes, o la factura de este mes
 * cuyo IVA es de uno anterior.
 */
const explicadaPorOtroMes = (periodo: string) =>
  sql`exists (select 1 from ${documentos} o where o.empresa_id = ${dteEmitidos.empresaId} and (
    (o.autorizacion_fel = ${dteEmitidos.autorizacionFel} and o.sustituta_autorizacion_fel is not null)
    or (o.periodo < ${periodo}::date
      and ${dteEmitidos.autorizacionFel} in (o.autorizacion_fel, o.sustituta_autorizacion_fel))))`;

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
        // Registrado en otro mes sale en «sin registrar»: aquí solo lo que cae en el libro del mismo mes.
        eq(documentos.periodo, periodo),
        distintos,
      ),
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
          isNull(documentos.sustitutaAutorizacionFel),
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
