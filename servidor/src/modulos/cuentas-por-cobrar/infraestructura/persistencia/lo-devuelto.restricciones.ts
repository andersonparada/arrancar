import { sql } from 'drizzle-orm';
import { check, foreignKey, uniqueIndex } from 'drizzle-orm/pg-core';
import { TIPOS_DE_DEVOLUCION } from '../../dominio/clase-del-cargo.js';
import { lista } from './compartido.js';
import { devolucionesDeSaldo } from './devoluciones.tablas.js';
import type { ColumnasDeDocumento } from './documentos-de-cartera.restricciones.js';

/** Lo propio del cargo que nace de lo devuelto de un cheque rechazado (CXC-5d), en `documentos`. */
type T = ColumnasDeDocumento;

/** La línea devuelta es del mismo cliente y de la misma empresa. */
export const llaveDeLoDevuelto = (t: T) =>
  foreignKey({
    name: 'documentos_devolucion_fk',
    columns: [t.devolucionDeSaldoId, t.empresaId, t.clienteId],
    foreignColumns: [devolucionesDeSaldo.id, devolucionesDeSaldo.empresaId, devolucionesDeSaldo.clienteId],
  });

/** Una línea devuelta da un cargo una sola vez, aunque se anule. */
export const unicoDeLoDevuelto = (t: T) =>
  uniqueIndex('documentos_devolucion_unico')
    .on(t.devolucionDeSaldoId)
    .where(sql`${t.devolucionDeSaldoId} is not null`);

export const restriccionesDeLoDevuelto = (t: T) => [
  check(
    'documentos_devolucion_segun_origen',
    sql`(${t.origen} = 'cheque_rechazado') = (${t.devolucionDeSaldoId} is not null)`,
  ),
  check(
    'documentos_tipo_de_cheque_rechazado',
    sql`(${t.origen} = 'cheque_rechazado') = (${t.tipo} in (${lista(TIPOS_DE_DEVOLUCION)}))
      and (${t.origen} <> 'cheque_rechazado' or ${t.clase} = 'cargo')`,
  ),
];
