import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { CATALOGO_DE_ESPECIES, ESPECIES, type Especie } from '../../dominio/especies.js';
import { TURNOS_DE_ORDENO, type TurnoDeOrdeno } from '../../dominio/ordeno.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/** Las especies con lactancia que se ordeña: las únicas que llevan ordeño. */
const ESPECIES_QUE_SE_ORDENAN = ESPECIES.filter((especie) => CATALOGO_DE_ESPECIES[especie].ordena);

/** Los litros por destino no son negativos y suman el total (la merma es lo que falta). */
const destinosDeOrdeno = (
  t: Record<
    | 'litrosTotales'
    | 'litrosEntregados'
    | 'litrosATerneros'
    | 'litrosConsumoInterno'
    | 'litrosDescartados'
    | 'litrosMerma',
    AnyPgColumn
  >,
) => [
  check(
    'ordenos_destinos_no_negativos',
    sql`${t.litrosEntregados} >= 0 and ${t.litrosATerneros} >= 0 and ${t.litrosConsumoInterno} >= 0 and ${t.litrosDescartados} >= 0 and ${t.litrosMerma} >= 0`,
  ),
  check(
    'ordenos_destinos_suman_el_total',
    sql`${t.litrosEntregados} + ${t.litrosATerneros} + ${t.litrosConsumoInterno} + ${t.litrosDescartados} + ${t.litrosMerma} = ${t.litrosTotales}`,
  ),
];

const litros = () => numeric({ precision: 10, scale: 2 });

/**
 * La leche del día y turno de una finca, con a dónde fue (`diseno-ganaderia.md` §5.14 y §22.4): la suma de los destinos es
 * el total y la merma es lo que falta. La leche de cabra y la de vaca van a tanques y compradores distintos, así que
 * el único incluye la especie. Se lee y escribe con la seguridad por empresa y por las fincas que ve cada usuario.
 */
export const ordenos = esquemaGanaderia.table(
  'ordenos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    fecha: date().notNull(),
    especie: text().$type<Especie>().default('bovino').notNull(),
    turno: text().$type<TurnoDeOrdeno>().notNull(),
    hembrasOrdenadas: smallint(),
    litrosTotales: litros().notNull(),
    litrosEntregados: litros().default('0').notNull(),
    litrosATerneros: litros().default('0').notNull(),
    litrosConsumoInterno: litros().default('0').notNull(),
    litrosDescartados: litros().default('0').notNull(),
    litrosMerma: litros().default('0').notNull(),
    observaciones: text(),
    claveDeCaptura: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'ordenos_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    unique('ordenos_id_empresa_unico').on(t.id, t.empresaId),
    unique('ordenos_finca_fecha_turno_especie_unico').on(t.empresaId, t.localidadId, t.fecha, t.turno, t.especie),
    uniqueIndex('ordenos_clave_de_captura_unica')
      .on(t.empresaId, t.claveDeCaptura)
      .where(sql`${t.claveDeCaptura} is not null`),
    index('ordenos_lista_idx').on(t.empresaId, t.localidadId, t.fecha.desc()),
    check('ordenos_turno_valido', sql`${t.turno} in (${enSql(TURNOS_DE_ORDENO)})`),
    check('ordenos_especie_que_se_ordena', sql`${t.especie} in (${enSql(ESPECIES_QUE_SE_ORDENAN)})`),
    check('ordenos_hembras_no_negativas', sql`${t.hembrasOrdenadas} is null or ${t.hembrasOrdenadas} >= 0`),
    check('ordenos_litros_totales_positivos', sql`${t.litrosTotales} > 0`),
    ...destinosDeOrdeno(t),
    check('ordenos_observaciones_largo', textoRecortado(t.observaciones, 300)),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);

/**
 * Los litros de un ordeño que se lleva un comprador (§5.14). `comprador` guarda el nombre como estaba al entregar, con
 * o sin tercero. Un ordeño con entregas no se borra a ciegas: sus entregas se quitan primero, con su auditoría. Se lee y
 * escribe con la seguridad por empresa y por la finca del ordeño (política de padre).
 */
export const entregasDeLeche = esquemaGanaderia.table(
  'entregas_de_leche',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ordenoId: uuid().notNull(),
    compradorId: uuid().references(() => terceros.id),
    comprador: text().notNull(),
    litros: litros().notNull(),
    referencia: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'entregas_de_leche_ordeno_fk',
      columns: [t.ordenoId, t.empresaId],
      foreignColumns: [ordenos.id, ordenos.empresaId],
    }).onDelete('restrict'),
    index('entregas_de_leche_ordeno_idx').on(t.ordenoId),
    index('entregas_de_leche_comprador_idx')
      .on(t.compradorId)
      .where(sql`${t.compradorId} is not null`),
    check('entregas_de_leche_litros_positivos', sql`${t.litros} > 0`),
    check(
      'entregas_de_leche_comprador_largo',
      sql`char_length(${t.comprador}) between 1 and 150 and ${t.comprador} = btrim(${t.comprador})`,
    ),
    check('entregas_de_leche_referencia_largo', textoRecortado(t.referencia, 60)),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.ordenos', hija: 'entregas_de_leche', columna: 'ordeno_id' }),
  ],
);
