import { sql } from 'drizzle-orm';
import { check, foreignKey, index, jsonb, numeric, smallint, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { OrdenDto } from '../../aplicacion/dto/orden.dto.js';
import { esquemaCompras } from './esquema.tablas.js';
import { ordenes } from './ordenes.tablas.js';

/** La copia de cada versión enviada o corregida: solo se agrega. */
export const versionesDeOrdenes = esquemaCompras.table(
  'versiones_de_ordenes',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ordenId: uuid().notNull(),
    version: smallint().notNull(),
    /** Con el nombre y el NIT del proveedor de ese momento. */
    contenido: jsonb().$type<OrdenDto>().notNull(),
    totalEnQuetzales: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Cuántas personas pide autorizarla; cero sin autorización. */
    personasPedidas: smallint().notNull().default(0),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'versiones_de_ordenes_orden_fk',
      columns: [t.ordenId, t.empresaId],
      foreignColumns: [ordenes.id, ordenes.empresaId],
    }).onDelete('cascade'),
    unique('versiones_de_ordenes_id_empresa_unico').on(t.id, t.empresaId),
    index('versiones_de_ordenes_empresa_idx').on(t.empresaId),
    unique('versiones_de_ordenes_unica').on(t.ordenId, t.version),
    check('versiones_de_ordenes_personas', sql`${t.personasPedidas} >= 0`),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'compras.ordenes', hija: 'compras.versiones_de_ordenes', columna: 'orden_id' }),
  ],
);
