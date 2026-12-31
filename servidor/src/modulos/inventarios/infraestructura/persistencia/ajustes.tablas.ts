import { sql } from 'drizzle-orm';
import {
  date,
  foreignKey,
  index,
  integer,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  boolean,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoDeAjuste, OrigenDeAjuste } from '../../dominio/ajuste.js';
import { ALCANCE_DE_BODEGAS } from './alcance-de-bodegas.js';
import { reglasDeAjuste } from './ajustes.reglas.js';
import { bodegas } from './bodegas.tablas.js';
import { conteos } from './conteos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';

/**
 * Los faltantes y sobrantes de una bodega que esperan aprobación (§5.17). Al aprobarse generan su documento de clase
 * `ajuste` (que lleva `ajuste_id`); uno aprobado se anula anulando ese documento. Cada usuario solo ve los de las
 * bodegas que tiene asignadas. El origen «conteo» llega con el inventario físico (INV-10).
 */
export const ajustes = esquemaInventarios.table(
  'ajustes',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    bodegaId: uuid().notNull(),
    origen: text().$type<OrigenDeAjuste>().notNull().default('manual'),
    conteoId: uuid(),
    estado: text().$type<EstadoDeAjuste>().notNull().default('por_aprobar'),
    aprobadoEn: timestamp({ withTimezone: true }),
    aprobadoPor: uuid(),
    /** Lo aprobó el dueño nombrado que lo había registrado, sin otra persona. */
    aprobadoPorElDueno: boolean().notNull().default(false),
    rechazadoEn: timestamp({ withTimezone: true }),
    rechazadoPor: uuid(),
    motivoDeRechazo: text(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'ajustes_bodega_fk',
      columns: [t.bodegaId, t.empresaId],
      foreignColumns: [bodegas.id, bodegas.empresaId],
    }),
    foreignKey({
      name: 'ajustes_conteo_fk',
      columns: [t.conteoId, t.empresaId],
      foreignColumns: [conteos.id, conteos.empresaId],
    }),
    uniqueIndex('ajustes_un_ajuste_por_conteo')
      .on(t.conteoId)
      .where(sql`${t.conteoId} is not null`),
    unique('ajustes_numero_unico').on(t.empresaId, t.numero),
    unique('ajustes_id_empresa_unico').on(t.id, t.empresaId),
    index('ajustes_bodega_fecha_idx').on(t.bodegaId, t.fecha),
    index('ajustes_estado_idx').on(t.empresaId, t.estado, t.fecha),
    index('ajustes_perdidas_por_aprobar_idx')
      .on(t.empresaId, t.bodegaId)
      .where(sql`${t.origen} = 'produccion' and ${t.estado} = 'por_aprobar'`),
    ...reglasDeAjuste(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id'),
  ],
);
