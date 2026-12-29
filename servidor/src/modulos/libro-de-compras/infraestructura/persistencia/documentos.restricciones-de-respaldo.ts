import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<'id' | 'empresaId' | 'tipo' | 'estado' | 'respaldaDocumentoId', AnyPgColumn>;

/** La factura que respalda un recibo: de la misma empresa, nunca una nota ni otro recibo, y una sola vigente por recibo. */
export const restriccionesDeRespaldo = (t: Columnas) => [
  check(
    'documentos_respaldo_es_factura',
    sql`${t.respaldaDocumentoId} is null or ${t.tipo} not in ('recibo', 'nota_de_credito', 'nota_de_debito')`,
  ),
  foreignKey({
    name: 'documentos_respalda_fk',
    columns: [t.respaldaDocumentoId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
  uniqueIndex('documentos_un_respaldo_vigente')
    .on(t.respaldaDocumentoId)
    .where(sql`${t.estado} = 'vigente' and ${t.respaldaDocumentoId} is not null`),
  index('documentos_respalda_idx')
    .on(t.respaldaDocumentoId)
    .where(sql`${t.respaldaDocumentoId} is not null`),
];
