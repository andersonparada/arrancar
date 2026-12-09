import { boolean, foreignKey, index, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/** Las variedades de cada cultivo (`diseno-cultivos.md` §5.2); el nombre no se repite dentro del cultivo. */
export const variedades = esquemaCultivos.table(
  'variedades',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cultivoId: uuid().notNull(),
    nombre: text().notNull(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'variedades_cultivo_fk',
      columns: [t.cultivoId, t.empresaId],
      foreignColumns: [cultivos.id, cultivos.empresaId],
    }).onDelete('cascade'),
    uniqueIndex('variedades_nombre_unico').on(t.cultivoId, nombreNormalizado(t.nombre)),
    // Destino de la llave del ciclo: así no mezcla la variedad de otro cultivo.
    unique('variedades_id_empresa_cultivo_unico').on(t.id, t.empresaId, t.cultivoId),
    index('variedades_cultivo_idx').on(t.cultivoId),
    politicaPorEmpresa(),
  ],
);
