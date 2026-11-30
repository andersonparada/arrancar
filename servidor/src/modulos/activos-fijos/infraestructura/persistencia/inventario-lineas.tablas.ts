import { boolean, integer, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoFisico, ResultadoDeConteo } from '../../dominio/linea-de-inventario.js';
import { esquemaActivosFijos } from './esquema.tablas.js';
import { indicesDeLinea, llavesDeLinea, reglasDeLinea } from './inventario-lineas.llaves-y-reglas.js';

/**
 * Los activos que se esperaba encontrar en un inventario (copiados al abrirlo) y lo que se halló (diseño §5.13). En
 * los grupos lleva la cantidad esperada y la encontrada. Solo `politicaPorEmpresa()`.
 */
export const inventarioLineas = esquemaActivosFijos.table(
  'inventario_lineas',
  {
    inventarioId: uuid().notNull(),
    activoId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    resultado: text().$type<ResultadoDeConteo>().notNull().default('pendiente'),
    localidadEncontradaId: uuid(),
    estadoFisico: text().$type<EstadoFisico>(),
    observacion: text(),
    contadoEn: timestamp({ withTimezone: true }),
    contadoPor: uuid(),
    leidoPorQr: boolean().notNull().default(false),
    cantidadEsperada: integer().notNull().default(1),
    cantidadEncontrada: integer(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llavesDeLinea(t), ...indicesDeLinea(t), ...reglasDeLinea(t), politicaPorEmpresa()],
);
