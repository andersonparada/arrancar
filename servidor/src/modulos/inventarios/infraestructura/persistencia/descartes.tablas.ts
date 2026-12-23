import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { CAUSAS_DE_DESCARTE_DE_COMPRA } from '../../../core/contratos/libro-de-compras-inventario.contratos.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';

const causasEnSql = sql.raw(CAUSAS_DE_DESCARTE_DE_COMPRA.map((causa) => `'${causa}'`).join(', '));

/**
 * Las líneas del libro que se apartaron de la bandeja «Por recibir» porque eran gasto (§5.16). Descartar una línea
 * marcada le quita la marca de inventario en el libro (`quito_la_marca`), y devolverla a la bandeja se la vuelve a
 * poner; esta tabla queda como la historia con el motivo, y con ella se sabe si la línea estaba en el puente en una
 * fecha pasada. La llave a la línea borra el descarte con ella: su rastro ya
 * está en la auditoría (`descartar`).
 */
export const descartesDeLineas = esquemaInventarios.table(
  'descartes_de_lineas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoDeCompraId: uuid().notNull(),
    lineaDeDocumentoId: uuid().notNull(),
    motivo: text().notNull(),
    /**
     * Si la compra ya está en los saldos iniciales o es un gasto; nula si nadie lo dijo. Ya decidió una partida: el
     * disparador `descartes_de_lineas_fijos` no deja cambiarla (se devuelve la línea y se descarta otra vez).
     */
    causa: text({ enum: CAUSAS_DE_DESCARTE_DE_COMPRA }),
    /** Si el descarte quitó la marca de inventario del libro: solo entonces devolverlo la vuelve a poner. */
    quitoLaMarca: boolean().notNull(),
    /** El día real del descarte. La partida lleva la fecha de efecto: la mayor entre este día y el inicio de la empresa. */
    fecha: date().notNull(),
    /** Si el costo de la línea estaba en el puente de compras de inventario justo antes de descartarla. */
    estabaEnElPuente: boolean().default(false).notNull(),
    vigente: boolean().default(true).notNull(),
    devueltoEn: timestamp({ withTimezone: true }),
    devueltoPor: uuid(),
    fechaDeDevolucion: date(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'descartes_de_lineas_linea_fk',
      columns: [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId],
      foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
    }).onDelete('cascade'),
    uniqueIndex('descartes_de_lineas_vigente_unico')
      .on(t.lineaDeDocumentoId)
      .where(sql`${t.vigente}`),
    index('descartes_de_lineas_documento_idx').on(t.documentoDeCompraId),
    index('descartes_de_lineas_linea_fecha_idx').on(t.lineaDeDocumentoId, t.fecha),
    index('descartes_de_lineas_recientes_idx')
      .on(t.empresaId, t.creadoEn, t.id)
      .where(sql`${t.vigente}`),
    check('descartes_de_lineas_causa_valida', sql`${t.causa} is null or ${t.causa} in (${causasEnSql})`),
    check('descartes_de_lineas_causa_con_marca', sql`${t.causa} is null or ${t.quitoLaMarca}`),
    check('descartes_de_lineas_motivo_largo', sql`char_length(btrim(${t.motivo})) between 1 and 300`),
    check('descartes_de_lineas_devolucion', sql`(not ${t.vigente}) = (${t.devueltoEn} is not null)`),
    politicaPorEmpresa(),
  ],
);
