/**
 * El estado de cuenta entra por el recibo, el documento o la devolución del cliente, que tienen índice por cliente. Las
 * tablas que cuelgan de ellos no lo tienen: filtrarlas por `cliente_id` recorre las filas de todos.
 */
import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { hechosDelClienteSql } from './hechos-del-cliente.sql.js';

/** Las tablas de `cuentas_por_cobrar` con índice que empieza por `(empresa_id, cliente_id)`. */
const CON_INDICE_POR_CLIENTE = ['cobros', 'documentos', 'devoluciones'];
const FILTROS_POR_CLIENTE = 12;

describe('consulta del estado de cuenta', () => {
  it('filtra el cliente solo en tablas que tienen índice por cliente, en cada parte', () => {
    const { sql } = new PgDialect().sqlToQuery(hechosDelClienteSql(crypto.randomUUID(), '2026-12-31'));
    const tablas = new Map(
      [...sql.matchAll(/(?:from|join) cuentas_por_cobrar\.(\w+) (\w+)\b/g)].map(([, tabla, alias]) => [alias, tabla]),
    );
    const filtradas = [...sql.matchAll(/\b(\w+)\.cliente_id = \$\d+/g)].map(([, alias]) => tablas.get(alias));
    expect(filtradas).toHaveLength(FILTROS_POR_CLIENTE);
    expect(filtradas.filter((tabla) => !CON_INDICE_POR_CLIENTE.includes(tabla!))).toEqual([]);
  });
});
