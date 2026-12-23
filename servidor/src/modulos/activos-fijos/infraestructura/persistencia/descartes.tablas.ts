import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import type { CausaDeDescarte } from '../../dominio/descarte.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { esquemaActivosFijos } from './esquema.tablas.js';

type ColumnasDeClasificacion = Record<'empresaId' | 'lineaDeDocumentoId' | 'causa' | 'conceptoDeGastoId', AnyPgColumn>;

/** CT-ORI-g: la causa del descarte y el concepto de gasto, de la misma empresa. */
function reglasDeClasificacion(t: ColumnasDeClasificacion) {
  return [
    foreignKey({
      name: 'descartes_de_lineas_concepto_fk',
      columns: [t.conceptoDeGastoId, t.empresaId],
      foreignColumns: [conceptosDeGasto.id, conceptosDeGasto.empresaId],
    }),
    index('descartes_de_lineas_concepto_idx')
      .on(t.conceptoDeGastoId)
      .where(sql`${t.conceptoDeGastoId} is not null`),
    index('descartes_de_lineas_linea_idx').on(t.lineaDeDocumentoId),
    check('descartes_de_lineas_causa', sql`${t.causa} is null or ${t.causa} in ('saldos_iniciales', 'gasto')`),
    check(
      'descartes_de_lineas_concepto_segun_causa',
      sql`${t.conceptoDeGastoId} is null or ${t.causa} is distinct from 'saldos_iniciales'`,
    ),
  ];
}

/**
 * Las líneas del libro que se apartaron de la bandeja «Por capitalizar» porque eran gasto (diseño §5.5). La llave a la
 * línea borra el descarte con ella: un descarte sin línea no sirve y su rastro ya está en la auditoría (`descartar`).
 */
export const descartesDeLineas = esquemaActivosFijos.table(
  'descartes_de_lineas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoDeCompraId: uuid().notNull(),
    lineaDeDocumentoId: uuid().notNull(),
    motivo: text().notNull(),
    vigente: boolean().default(true).notNull(),
    devueltoEn: timestamp({ withTimezone: true }),
    devueltoPor: uuid(),
    /** Solo en una compra anterior al inicio de la empresa (CT-ORI-g); nula vale como gasto. */
    causa: text().$type<CausaDeDescarte>(),
    /** A qué gasto va; nulo si falta por completar o la causa es «saldos iniciales». */
    conceptoDeGastoId: uuid(),
    /** `false` en los descartes anteriores a CT-ORI-g: su salida aún no llegó a Contabilidad. */
    eventoPublicado: boolean().default(false).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'descartes_de_lineas_linea_fk',
      columns: [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId],
      foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
    }).onDelete('cascade'),
    ...reglasDeClasificacion(t),
    uniqueIndex('descartes_de_lineas_vigente_unico')
      .on(t.lineaDeDocumentoId)
      .where(sql`${t.vigente}`),
    index('descartes_de_lineas_documento_idx').on(t.documentoDeCompraId),
    /** «Descartadas»: las vigentes de la empresa, las más recientes primero (se recorre al revés). */
    index('descartes_de_lineas_recientes_idx')
      .on(t.empresaId, t.creadoEn, t.id)
      .where(sql`${t.vigente}`),
    check('descartes_de_lineas_motivo_largo', sql`char_length(btrim(${t.motivo})) between 1 and 300`),
    check('descartes_de_lineas_devolucion', sql`(not ${t.vigente}) = (${t.devueltoEn} is not null)`),
    politicaPorEmpresa(),
  ],
);
