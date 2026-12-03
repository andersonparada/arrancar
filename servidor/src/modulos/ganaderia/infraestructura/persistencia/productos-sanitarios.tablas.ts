import { sql } from 'drizzle-orm';
import { boolean, foreignKey, index, numeric, smallint, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { TipoDeProductoSanitario, UnidadDeDosis } from '../../dominio/producto-sanitario.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { reglasDeProductoSanitario } from './productos-sanitarios.reglas.js';

/**
 * Los productos sanitarios de cada empresa; la seguridad por empresa (RLS) oculta los de otras. El nombre no repite
 * aunque cambien mayúsculas o tildes, y un artículo de Inventarios se liga a un solo producto.
 */
export const productosSanitarios = esquemaGanaderia.table(
  'productos_sanitarios',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    tipo: text().$type<TipoDeProductoSanitario>().notNull(),
    principioActivo: text(),
    diasDeRetiroDeLeche: smallint().default(0).notNull(),
    diasDeRetiroDeCarne: smallint().default(0).notNull(),
    dosisSugerida: numeric({ precision: 10, scale: 3 }),
    unidadDeDosis: text().$type<UnidadDeDosis>(),
    articuloId: uuid(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('productos_sanitarios_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    uniqueIndex('productos_sanitarios_articulo_unico')
      .on(t.empresaId, t.articuloId)
      .where(sql`${t.articuloId} is not null`),
    // Destino de la llave compuesta de las aplicaciones.
    unique('productos_sanitarios_id_empresa_unico').on(t.id, t.empresaId),
    index('productos_sanitarios_articulo_idx')
      .on(t.articuloId)
      .where(sql`${t.articuloId} is not null`),
    foreignKey({
      name: 'productos_sanitarios_articulo_fk',
      columns: [t.articuloId, t.empresaId],
      foreignColumns: [articulos.id, articulos.empresaId],
    }),
    ...reglasDeProductoSanitario(t),
    politicaPorEmpresa(),
  ],
);
