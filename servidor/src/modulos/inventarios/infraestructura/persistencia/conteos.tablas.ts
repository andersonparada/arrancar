import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoDeConteo } from '../../dominio/conteo.js';
import { ALCANCE_DE_BODEGAS } from './alcance-de-bodegas.js';
import { bodegas } from './bodegas.tablas.js';
import { categorias } from './categorias.tablas.js';
import { reglasDeConteo } from './conteos.reglas.js';
import { esquemaInventarios } from './esquema.tablas.js';

/**
 * El inventario físico de una bodega (§5.18): copia la existencia teórica al abrir y, con `bloquea_la_bodega`, la
 * bodega no admite movimientos hasta que se cierre o se anule. Al cerrar, las diferencias crean un ajuste por aprobar.
 * Una bodega lleva un solo conteo en curso. Cada usuario solo ve los de las bodegas que tiene asignadas.
 */
export const conteos = esquemaInventarios.table(
  'conteos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    bodegaId: uuid().notNull(),
    /** Nulo: se cuenta toda la bodega; con categoría, un conteo parcial. */
    categoriaId: uuid(),
    /** El momento de la existencia teórica. */
    congeladoEn: timestamp({ withTimezone: true }).notNull(),
    /** La fecha del acta y del ajuste que nace al cerrar. */
    fecha: date({ mode: 'string' }).notNull(),
    /** Copia de `inventarios.conteos.bloquear_bodega` al abrir: lo que se pactó no cambia con la configuración. */
    bloqueaLaBodega: boolean().notNull(),
    estado: text().$type<EstadoDeConteo>().notNull().default('en_curso'),
    cerradoEn: timestamp({ withTimezone: true }),
    cerradoPor: uuid(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    participantes: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'conteos_bodega_fk',
      columns: [t.bodegaId, t.empresaId],
      foreignColumns: [bodegas.id, bodegas.empresaId],
    }),
    foreignKey({
      name: 'conteos_categoria_fk',
      columns: [t.categoriaId, t.empresaId],
      foreignColumns: [categorias.id, categorias.empresaId],
    }),
    unique('conteos_numero_unico').on(t.empresaId, t.numero),
    unique('conteos_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('conteos_uno_en_curso_por_bodega')
      .on(t.bodegaId)
      .where(sql`${t.estado} = 'en_curso'`),
    index('conteos_bodega_fecha_idx').on(t.bodegaId, t.fecha),
    index('conteos_estado_idx').on(t.empresaId, t.estado, t.fecha),
    ...reglasDeConteo(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id'),
  ],
);
