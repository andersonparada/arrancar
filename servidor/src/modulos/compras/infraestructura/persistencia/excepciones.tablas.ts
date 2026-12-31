import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, text, uuid } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { CLASES_DE_DIFERENCIA, type ClaseDeDiferencia } from '../../dominio/cotejo.js';
import { LARGO_DEL_MOTIVO } from '../../dominio/reglas-de-la-orden.js';
import { esquemaCompras } from './esquema.tablas.js';
import { ordenes } from './ordenes.tablas.js';

/** Las diferencias que alguien aceptó, con su motivo y hasta qué monto. */
export const excepciones = esquemaCompras.table(
  'excepciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ordenId: uuid().notNull(),
    documentoDeCompraId: uuid().notNull(),
    clase: text().$type<ClaseDeDiferencia>().notNull(),
    /** En la moneda de la orden: si la diferencia crece, vuelve a avisar. */
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    motivo: text().notNull(),
    aceptadaPor: uuid().notNull(),
    propia: boolean().notNull(),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    check('excepciones_clase', sql`${t.clase} in (${enSql(CLASES_DE_DIFERENCIA)})`),
    check('excepciones_motivo_largo', textoRecortado(t.motivo, LARGO_DEL_MOTIVO)),
    foreignKey({
      name: 'excepciones_orden_fk',
      columns: [t.ordenId, t.empresaId],
      foreignColumns: [ordenes.id, ordenes.empresaId],
    }),
    foreignKey({
      name: 'excepciones_documento_fk',
      columns: [t.documentoDeCompraId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }).onDelete('cascade'),
    index('excepciones_empresa_idx').on(t.empresaId),
    index('excepciones_orden_idx').on(t.ordenId, t.empresaId),
    index('excepciones_documento_idx').on(t.documentoDeCompraId, t.empresaId),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'compras.ordenes', hija: 'compras.excepciones', columna: 'orden_id' }),
  ],
);
