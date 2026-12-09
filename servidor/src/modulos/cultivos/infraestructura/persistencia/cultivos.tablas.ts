import { sql } from 'drizzle-orm';
import { boolean, check, integer, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/** Los cultivos de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const cultivos = esquemaCultivos.table(
  'cultivos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    clase: text().$type<'anual' | 'permanente' | 'semipermanente'>().notNull(),
    nombreCientifico: text(),
    tratamientoDeSiembra: text().$type<'plantacion' | 'ciclo_productivo'>(),
    diasDeCiclo: integer(),
    mesesDeFormacion: integer(),
    diasAPrimeraCosecha: integer(),
    vidaProductivaMeses: integer(),
    unidadDeRendimiento: text(),
    rendimientoEsperado: numeric({ precision: 12, scale: 2 }),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('cultivos_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    // Destino de las llaves compuestas de variedades, productos, plantaciones y ciclos.
    unique('cultivos_id_empresa_unico').on(t.id, t.empresaId),
    check('cultivos_clase_valida', sql`${t.clase} in ('anual', 'permanente', 'semipermanente')`),
    check(
      'cultivos_tratamiento_valido',
      sql`(${t.clase} = 'anual') = (${t.tratamientoDeSiembra} is null) and (${t.tratamientoDeSiembra} is null or ${t.tratamientoDeSiembra} in ('plantacion', 'ciclo_productivo'))`,
    ),
    check(
      'cultivos_tiempos_validos',
      sql`${t.diasDeCiclo} between 1 and 3650 and ${t.mesesDeFormacion} between 1 and 240 and ${t.diasAPrimeraCosecha} between 1 and 3650 and ${t.vidaProductivaMeses} between 1 and 1200`,
    ),
    check(
      'cultivos_formacion_solo_de_plantas_que_duran',
      sql`${t.clase} <> 'anual' or (${t.mesesDeFormacion} is null and ${t.diasAPrimeraCosecha} is null and ${t.vidaProductivaMeses} is null)`,
    ),
    check('cultivos_rendimiento_valido', sql`${t.rendimientoEsperado} is null or ${t.rendimientoEsperado} > 0`),
    politicaPorEmpresa(),
  ],
);
