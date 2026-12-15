import { date, foreignKey, index, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { EstadoDeSuministro } from '../../dominio/suministro.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { lotes } from './lotes.tablas.js';
import { reglasDeSuministro } from './suministros.reglas.js';

/**
 * El alimento que sale de una bodega hacia un lote (`diseno-ganaderia.md` GAN-10). Siempre descargó inventario
 * (`documento_de_inventario_id`, sin llave como el origen de Inventarios): se anula (con la salida de bodega), no se
 * borra. `bodega_id` no lleva llave: Inventarios valida la bodega al descargar. `cantidad` va en la unidad base del
 * artículo y `kilos` es lo que pesa (base de la conversión alimenticia). Se lee y escribe con la seguridad por empresa y
 * por la finca del lote (política de padre).
 */
export const suministros = esquemaGanaderia.table(
  'suministros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    loteId: uuid().notNull(),
    fecha: date().notNull(),
    articuloId: uuid().notNull(),
    bodegaId: uuid().notNull(),
    cantidad: numeric({ precision: 14, scale: 3 }).notNull(),
    kilos: numeric({ precision: 12, scale: 2 }),
    observaciones: text(),
    documentoDeInventarioId: uuid().notNull(),
    estado: text().$type<EstadoDeSuministro>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'suministros_lote_fk',
      columns: [t.loteId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    foreignKey({
      name: 'suministros_articulo_fk',
      columns: [t.articuloId, t.empresaId],
      foreignColumns: [articulos.id, articulos.empresaId],
    }),
    index('suministros_lote_idx').on(t.loteId, t.fecha.desc()),
    index('suministros_articulo_idx').on(t.articuloId),
    ...reglasDeSuministro(t),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.lotes', hija: 'suministros', columna: 'lote_id' }),
  ],
);
