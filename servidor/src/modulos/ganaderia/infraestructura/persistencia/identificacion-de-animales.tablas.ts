import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  CAMPOS_DE_IDENTIFICACION,
  MOTIVOS_DE_CAMBIO_DE_IDENTIFICACION,
  type CampoDeIdentificacion,
  type MotivoDeCambioDeIdentificacion,
} from '../../aplicacion/dto/historiales-del-animal.dto.js';
import { colgandoDelAnimal } from './historial-de-animal.restricciones.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { fierros } from './fierros.tablas.js';

/**
 * Los fierros que lleva cada animal desde una fecha: propios (del catálogo) o ajenos (texto). Sin exclusión por
 * fechas: un animal puede llevar varios fierros a la vez.
 */
export const fierrosDeAnimales = esquemaGanaderia.table(
  'fierros_de_animales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid().notNull(),
    fecha: date().notNull(),
    fierroId: uuid(),
    fierroAjeno: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDelAnimal('fierros_de_animales', t),
    foreignKey({
      name: 'fierros_de_animales_fierro_fk',
      columns: [t.fierroId, t.empresaId],
      foreignColumns: [fierros.id, fierros.empresaId],
    }),
    index('fierros_de_animales_animal_idx').on(t.animalId, t.fecha),
    index('fierros_de_animales_fierro_idx')
      .on(t.fierroId)
      .where(sql`${t.fierroId} is not null`),
    check('fierros_de_animales_uno_solo', sql`(${t.fierroId} is null) <> (${t.fierroAjeno} is null)`),
    check('fierros_de_animales_ajeno_largo', textoRecortado(t.fierroAjeno, 80)),
  ],
);

/** El arete o el DIIO que se reemplazó, con su motivo: trazabilidad que la aplicación solo agrega, nunca cambia ni borra. */
export const cambiosDeIdentificacion = esquemaGanaderia.table(
  'cambios_de_identificacion',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid().notNull(),
    fecha: date().notNull(),
    campo: text().$type<CampoDeIdentificacion>().notNull(),
    anterior: text(),
    nuevo: text(),
    motivo: text().$type<MotivoDeCambioDeIdentificacion>().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDelAnimal('cambios_de_identificacion', t),
    index('cambios_de_identificacion_animal_idx').on(t.animalId, t.fecha),
    check('cambios_de_identificacion_campo_valido', sql`${t.campo} in (${enSql(CAMPOS_DE_IDENTIFICACION)})`),
    check(
      'cambios_de_identificacion_motivo_valido',
      sql`${t.motivo} in (${enSql(MOTIVOS_DE_CAMBIO_DE_IDENTIFICACION)})`,
    ),
    check('cambios_de_identificacion_algo_cambio', sql`${t.anterior} is distinct from ${t.nuevo}`),
  ],
);
