import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { TODAS_LAS_CATEGORIAS } from '../../dominio/categorias.js';
import { PROPIEDADES, PROPOSITOS, type Propiedad } from '../../dominio/datos-del-animal.js';
import { MOTIVOS_DE_CATEGORIA, type MotivoDeCategoria } from '../../dominio/historial-de-categorias.js';
import { MOTIVOS_DE_PROPIEDAD, type MotivoDePropiedad } from '../../dominio/propiedad.js';
import { conVigencia } from './historial-de-animal.restricciones.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { traslados } from './traslados.tablas.js';

/** Las categorías y propósitos que tuvo cada animal, con su período; la vigente se copia en `animales`. */
export const categoriasDeAnimales = esquemaGanaderia.table(
  'categorias_de_animales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid().notNull(),
    desde: date().notNull(),
    hasta: date(),
    categoria: text().notNull(),
    proposito: text().notNull(),
    motivo: text().$type<MotivoDeCategoria>().notNull(),
    /** El parto o destete que la causó; sin llave. */
    eventoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...conVigencia('categorias_de_animales', t),
    check('categorias_de_animales_categoria_valida', sql`${t.categoria} in (${enSql(TODAS_LAS_CATEGORIAS)})`),
    check('categorias_de_animales_proposito_valido', sql`${t.proposito} in (${enSql(PROPOSITOS)})`),
    check('categorias_de_animales_motivo_valido', sql`${t.motivo} in (${enSql(MOTIVOS_DE_CATEGORIA)})`),
  ],
);

/** Dónde estuvo cada animal; la vigente se copia en `animales`. Los traslados (GAN-4) agregan sus llaves. */
export const ubicaciones = esquemaGanaderia.table(
  'ubicaciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid().notNull(),
    desde: date().notNull(),
    hasta: date(),
    localidadId: uuid().notNull(),
    parcelaId: uuid(),
    /** El traslado que la causó (nula en el alta). */
    trasladoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...conVigencia('ubicaciones', t),
    foreignKey({
      name: 'ubicaciones_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'ubicaciones_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }),
    foreignKey({
      name: 'ubicaciones_traslado_fk',
      columns: [t.trasladoId, t.empresaId],
      foreignColumns: [traslados.id, traslados.empresaId],
    }),
    index('ubicaciones_traslado_idx')
      .on(t.trasladoId)
      .where(sql`${t.trasladoId} is not null`),
  ],
);

/** De quién fue cada animal (propio, de tercero, en sociedad); la vigente se copia en `animales`. */
export const propiedadesDeAnimales = esquemaGanaderia.table(
  'propiedades_de_animales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid().notNull(),
    desde: date().notNull(),
    hasta: date(),
    propiedad: text().$type<Propiedad>().notNull(),
    propietarioId: uuid().references(() => terceros.id),
    propietario: text(),
    porcentajePropio: numeric({ precision: 5, scale: 2 }),
    motivo: text().$type<MotivoDePropiedad>().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...conVigencia('propiedades_de_animales', t),
    index('propiedades_de_animales_propietario_idx')
      .on(t.propietarioId)
      .where(sql`${t.propietarioId} is not null`),
    check('propiedades_de_animales_propiedad_valida', sql`${t.propiedad} in (${enSql(PROPIEDADES)})`),
    check('propiedades_de_animales_motivo_valido', sql`${t.motivo} in (${enSql(MOTIVOS_DE_PROPIEDAD)})`),
    check(
      'propiedades_de_animales_propietario',
      sql`(${t.propiedad} = 'propio') = (${t.propietario} is null) and (${t.propiedad} = 'propio' or char_length(${t.propietario}) between 1 and 150)`,
    ),
    check(
      'propiedades_de_animales_porcentaje',
      sql`(${t.propiedad} = 'en_sociedad') = (${t.porcentajePropio} is not null) and (${t.porcentajePropio} is null or (${t.porcentajePropio} > 0 and ${t.porcentajePropio} < 100))`,
    ),
  ],
);
