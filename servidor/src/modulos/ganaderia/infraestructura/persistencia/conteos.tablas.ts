import { date, foreignKey, index, integer, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { AlcanceDeConteo, EstadoDeConteo } from '../../dominio/conteo.js';
import type { Propiedad } from '../../dominio/datos-del-animal.js';
import type { Especie } from '../../dominio/especies.js';
import { animales } from './animales.tablas.js';
import { reglasDeLaLinea, reglasDelConteo } from './conteos.reglas.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { jornadas } from './jornadas.tablas.js';
import { lotes } from './lotes.tablas.js';

/**
 * Los conteos físicos de una finca (`diseno-ganaderia.md` §5.22). Abierto se cuenta; cerrado guarda la foto del sistema
 * en sus líneas y ya no se edita; nunca se borra: se anula, con su anulación completa. Se ve y se escribe con la
 * seguridad por empresa y por la finca. El único `(id, empresa_id, localidad_id)` es la llave de las líneas, que
 * impide un potrero de otra finca.
 */
export const conteos = esquemaGanaderia.table(
  'conteos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    fecha: date().notNull(),
    alcance: text().$type<AlcanceDeConteo>().default('finca').notNull(),
    responsable: text().notNull(),
    jornadaId: uuid(),
    estado: text().$type<EstadoDeConteo>().default('abierto').notNull(),
    cerradoEn: timestamp({ withTimezone: true }),
    observaciones: text(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'conteos_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'conteos_jornada_fk',
      columns: [t.jornadaId, t.empresaId],
      foreignColumns: [jornadas.id, jornadas.empresaId],
    }),
    unique('conteos_id_empresa_unico').on(t.id, t.empresaId),
    unique('conteos_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
    index('conteos_lista_idx').on(t.empresaId, t.localidadId, t.fecha.desc()),
    ...reglasDelConteo(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);

/**
 * Lo contado en un conteo, por corte (potrero, especie, categoría y propiedad). `localidad_id` repite la finca del
 * conteo para que la llave compuesta del potrero la fuerce. `cabezas_en_sistema` es la foto que fija el servidor al
 * cerrar. Un corte se cuenta una sola vez (único con nulos iguales). Se lee y escribe con la seguridad del conteo.
 */
export const lineasDeConteo = esquemaGanaderia.table(
  'lineas_de_conteo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    conteoId: uuid().notNull(),
    localidadId: uuid().notNull(),
    parcelaId: uuid(),
    especie: text().$type<Especie>().notNull(),
    loteId: uuid(),
    categoria: text().notNull(),
    propiedad: text().$type<Propiedad>().notNull(),
    cabezasContadas: integer().notNull(),
    cabezasEnSistema: integer(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'lineas_de_conteo_conteo_fk',
      columns: [t.conteoId, t.empresaId, t.localidadId],
      foreignColumns: [conteos.id, conteos.empresaId, conteos.localidadId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'lineas_de_conteo_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }),
    foreignKey({
      name: 'lineas_de_conteo_lote_fk',
      columns: [t.loteId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    unique('lineas_de_conteo_corte_unico')
      .on(t.conteoId, t.especie, t.parcelaId, t.loteId, t.categoria, t.propiedad)
      .nullsNotDistinct(),
    index('lineas_de_conteo_conteo_idx').on(t.conteoId),
    ...reglasDeLaLinea(t),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.conteos', hija: 'lineas_de_conteo', columna: 'conteo_id' }),
  ],
);

/**
 * Los animales que se vieron en un conteo por arete (la Manga): de ahí sale quién faltó. Un animal se cuenta una sola
 * vez por conteo. Se lee y escribe con la seguridad del conteo.
 */
export const animalesContados = esquemaGanaderia.table(
  'animales_contados',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    conteoId: uuid().notNull(),
    animalId: uuid().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'animales_contados_conteo_fk',
      columns: [t.conteoId, t.empresaId],
      foreignColumns: [conteos.id, conteos.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'animales_contados_animal_fk',
      columns: [t.animalId, t.empresaId],
      foreignColumns: [animales.id, animales.empresaId],
    }),
    unique('animales_contados_unico').on(t.conteoId, t.animalId),
    index('animales_contados_animal_idx').on(t.animalId),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.conteos', hija: 'animales_contados', columna: 'conteo_id' }),
  ],
);
