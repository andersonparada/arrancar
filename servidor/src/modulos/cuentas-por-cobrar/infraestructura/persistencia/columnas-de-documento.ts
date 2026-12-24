import { getTableColumns, sql } from 'drizzle-orm';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { reciboDeOrigen } from './etiqueta-del-documento.sql.js';

/** La fila de `documentos` más el recibo del que viene lo devuelto de un cheque rechazado. */
export const columnasDeDocumento = {
  ...getTableColumns(documentos),
  reciboDeOrigen: sql<string | null>`(${sql.raw(reciboDeOrigen('cuentas_por_cobrar.documentos'))})`,
};
