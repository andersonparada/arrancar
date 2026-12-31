import { and, asc, eq, gte, isNull, lt, ne, notExists, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DocumentoSinDte, SeccionDelCuadre } from '../../dominio/cuadre/cuadre-del-periodo.js';
import { sumarMeses } from '../../dominio/fechas-del-libro.js';
import { aSeccion, enCentavos, FILAS_POR_LISTA_DEL_CUADRE, totalDeLaLista } from './cuadre-comun.drizzle.js';
import { documentos } from './documentos.tablas.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';

/** La numeración de la factura que vale ante la SAT: la sustituta o, sin ella, la del documento. */
const serie = sql<string | null>`coalesce(${documentos.sustitutaSerie}, ${documentos.serie})`;
const numero = sql<string>`coalesce(${documentos.sustitutaNumero}, ${documentos.numero})`;
const fechaEmision = sql<string>`coalesce(${documentos.sustitutaFecha}, ${documentos.fechaEmision})::text`;

const columnas = {
  id: documentos.id,
  tipo: documentos.tipo,
  tipoDte: documentos.tipoDte,
  serie,
  numero,
  fechaEmision,
  nombreReceptor: documentos.nombreReceptor,
  total: documentos.total,
  iva: documentos.iva,
  cantidad: totalDeLaLista,
};

/** Las filas de la bandeja de la empresa del documento que cumplan la condición. */
const enLaBandeja = (condicion: ReturnType<typeof and>) =>
  transaccionEnCurso()
    .select({ uno: sql`1` })
    .from(dteEmitidos)
    .where(and(eq(dteEmitidos.empresaId, documentos.empresaId), condicion));

/** Del mes y sin sustituta: su autorización no está en la bandeja. */
const sinSuDte = (periodo: string) =>
  and(
    eq(documentos.periodo, periodo),
    isNull(documentos.sustitutaAutorizacionFel),
    sql`${documentos.autorizacionFel} is not null`,
    notExists(enLaBandeja(eq(dteEmitidos.autorizacionFel, documentos.autorizacionFel))),
  );

/**
 * La sustituta anotada en el mes se comprueba contra la SAT: tiene que estar vigente (o enlazada a este documento, y
 * entonces su anulación ya sale en «anulados en la SAT»). Sin esto, una sustituta inventada no se notaría.
 */
const sustitutaSinSuDte = (periodo: string) =>
  and(
    gte(documentos.sustitutaFecha, periodo),
    lt(documentos.sustitutaFecha, sumarMeses(periodo, 1)),
    notExists(
      enLaBandeja(
        and(
          eq(dteEmitidos.autorizacionFel, documentos.sustitutaAutorizacionFel),
          or(eq(dteEmitidos.estadoSat, 'vigente'), eq(dteEmitidos.documentoId, documentos.id)),
        ),
      ),
    ),
  );

/** Los documentos vigentes con FEL que la SAT no tiene en lo importado. */
export async function documentosSinDte(periodo: string): Promise<SeccionDelCuadre<DocumentoSinDte>> {
  const filas = await transaccionEnCurso()
    .select(columnas)
    .from(documentos)
    .where(
      and(
        eq(documentos.estado, 'vigente'),
        // La bandeja solo recibe quetzales: un DTE en moneda extranjera no se puede comparar (revisar con el primer cliente).
        eq(documentos.moneda, 'GTQ'),
        ne(documentos.tipo, 'factura_especial_recibida'),
        or(sinSuDte(periodo), sustitutaSinSuDte(periodo)),
      ),
    )
    .orderBy(asc(fechaEmision), asc(serie), asc(numero))
    .limit(FILAS_POR_LISTA_DEL_CUADRE);
  return aSeccion(filas, enCentavos);
}
