import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  unique,
  uniqueIndex,
  type AnyPgColumn,
  type ForeignKeyBuilder,
} from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { PARES_DE_ESPECIE_Y_CATEGORIA } from '../../dominio/categorias.js';
import {
  ESTADOS_DEL_ANIMAL,
  ORIGENES_DE_ANIMAL,
  PROPIEDADES,
  PROPOSITOS,
  SEXOS,
} from '../../dominio/datos-del-animal.js';
import { ESPECIES } from '../../dominio/especies.js';
import { bajas } from './bajas.tablas.js';
import { compras } from './compras.tablas.js';
import { lotes } from './lotes.tablas.js';
import { partos } from './partos.tablas.js';
import { razas } from './razas.tablas.js';

/** Las columnas de `animales` que usan sus restricciones (la tabla se pasa a sí misma). */
type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'arete'
  | 'diio'
  | 'nombre'
  | 'especie'
  | 'sexo'
  | 'castrado'
  | 'razaId'
  | 'detalleDeRaza'
  | 'fechaDeNacimiento'
  | 'nacimientoEstimado'
  | 'madreId'
  | 'padreId'
  | 'padreExterno'
  | 'proposito'
  | 'categoria'
  | 'localidadId'
  | 'parcelaId'
  | 'loteId'
  | 'origen'
  | 'propiedad'
  | 'fechaDeAlta'
  | 'partoId'
  | 'compraId'
  | 'detalleDeOrigen'
  | 'registroGenealogico'
  | 'estado'
  | 'bajaId'
  | 'observaciones',
  AnyPgColumn
>;

const llavesDeFiliacion = (t: Columnas) => [
  foreignKey({
    name: 'animales_raza_fk',
    columns: [t.razaId, t.empresaId],
    foreignColumns: [razas.id, razas.empresaId],
  }),
  foreignKey({
    name: 'animales_madre_fk',
    columns: [t.madreId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
  foreignKey({
    name: 'animales_padre_fk',
    columns: [t.padreId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
];

/** La cría nace de un parto, el comprado de una compra y el que sale del hato lleva su baja (ninguno se borra: se anulan). */
function llavesDeOrigenYBaja(t: Columnas): ForeignKeyBuilder[] {
  return [
    // La cría nacida de un parto (origen `nacimiento`).
    foreignKey({
      name: 'animales_parto_fk',
      columns: [t.partoId, t.empresaId],
      foreignColumns: [partos.id, partos.empresaId],
    }),
    // La compra que dio de alta al animal y la baja que lo sacó del hato (una compra o una baja anuladas no se borran).
    foreignKey({
      name: 'animales_compra_fk',
      columns: [t.compraId, t.empresaId],
      foreignColumns: [compras.id, compras.empresaId],
    }),
    foreignKey({
      name: 'animales_baja_fk',
      columns: [t.bajaId, t.empresaId],
      foreignColumns: [bajas.id, bajas.empresaId],
    }),
  ];
}

/** Todas las llaves compuestas llevan `empresa_id`: un animal nunca cruza de empresa. */
export function llavesDeAnimal(t: Columnas): ForeignKeyBuilder[] {
  return [
    ...llavesDeFiliacion(t),
    foreignKey({
      name: 'animales_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    // El potrero es de la finca del animal, por llave.
    foreignKey({
      name: 'animales_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }),
    // Igual el lote: un animal solo está en un lote de su finca.
    foreignKey({
      name: 'animales_lote_fk',
      columns: [t.loteId, t.empresaId, t.localidadId],
      foreignColumns: [lotes.id, lotes.empresaId, lotes.localidadId],
    }),
    ...llavesDeOrigenYBaja(t),
  ];
}

/** Únicos (el arete y el DIIO repiten solo entre los que ya salieron del hato) e índices del hato. */
export function unicosEIndicesDeAnimal(t: Columnas) {
  return [...unicosDeAnimal(t), ...indicesDeAnimal(t)];
}

const unicosDeAnimal = (t: Columnas) => [
  uniqueIndex('animales_arete_en_hato')
    .on(t.empresaId, t.arete)
    .where(sql`${t.estado} = 'en_hato' and ${t.arete} is not null`),
  uniqueIndex('animales_diio_en_hato')
    .on(t.empresaId, t.diio)
    .where(sql`${t.estado} = 'en_hato' and ${t.diio} is not null`),
  unique('animales_id_empresa_unico').on(t.id, t.empresaId),
  unique('animales_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
];

const indicesDeAnimal = (t: Columnas) => [
  index('animales_lista_idx').on(t.empresaId, t.localidadId, t.estado, t.categoria),
  index('animales_parcela_idx')
    .on(t.empresaId, t.parcelaId)
    .where(sql`${t.estado} = 'en_hato'`),
  index('animales_lote_idx')
    .on(t.empresaId, t.loteId)
    .where(sql`${t.estado} = 'en_hato' and ${t.loteId} is not null`),
  index('animales_madre_idx')
    .on(t.madreId)
    .where(sql`${t.madreId} is not null`),
  index('animales_padre_idx')
    .on(t.padreId)
    .where(sql`${t.padreId} is not null`),
  index('animales_raza_idx')
    .on(t.razaId)
    .where(sql`${t.razaId} is not null`),
  index('animales_propiedad_idx')
    .on(t.empresaId, t.propiedad)
    .where(sql`${t.estado} = 'en_hato' and ${t.propiedad} <> 'propio'`),
];

const paresDeCategoria = () =>
  sql.raw(PARES_DE_ESPECIE_Y_CATEGORIA.map(([especie, categoria]) => `('${especie}', '${categoria}')`).join(', '));

/** Las reglas de los datos del animal (§5.7): formas, listas y coherencia entre columnas. */
export function reglasDeAnimal(t: Columnas) {
  return [
    check('animales_arete_forma', sql`${t.arete} is null or ${t.arete} ~ '^[A-Z0-9-]{1,20}$'`),
    check('animales_diio_forma', sql`${t.diio} is null or ${t.diio} ~ '^[0-9]{6,15}$'`),
    check('animales_arete_obligatorio', sql`${t.arete} is not null or ${t.origen} = 'nacimiento'`),
    check('animales_nombre_largo', textoRecortado(t.nombre, 60)),
    check('animales_detalle_de_raza_largo', textoRecortado(t.detalleDeRaza, 80)),
    check('animales_padre_externo_largo', textoRecortado(t.padreExterno, 120)),
    check('animales_detalle_de_origen_largo', textoRecortado(t.detalleDeOrigen, 200)),
    check('animales_registro_genealogico_largo', textoRecortado(t.registroGenealogico, 60)),
    check('animales_observaciones_largo', textoRecortado(t.observaciones, 500)),
    check('animales_detalle_de_origen_en_otra', sql`${t.origen} <> 'otra' or ${t.detalleDeOrigen} is not null`),
    ...reglasDeListas(t),
    ...reglasDeCoherencia(t),
  ];
}

function reglasDeListas(t: Columnas) {
  const aves = ESPECIES.filter((especie) => especie !== 'ave');
  return [
    check('animales_especie_valida', sql`${t.especie} in (${enSql(aves)})`),
    check('animales_sexo_valido', sql`${t.sexo} in (${enSql(SEXOS)})`),
    check('animales_proposito_valido', sql`${t.proposito} in (${enSql(PROPOSITOS)})`),
    check('animales_origen_valido', sql`${t.origen} in (${enSql(ORIGENES_DE_ANIMAL)})`),
    check('animales_propiedad_valida', sql`${t.propiedad} in (${enSql(PROPIEDADES)})`),
    check('animales_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DEL_ANIMAL)})`),
    check('animales_categoria_de_la_especie', sql`(${t.especie}, ${t.categoria}) in (${paresDeCategoria()})`),
  ];
}

function reglasDeCoherencia(t: Columnas) {
  return [
    check('animales_castrado_solo_machos', sql`not ${t.castrado} or ${t.sexo} = 'macho'`),
    check(
      'animales_nacimiento_estimado_con_fecha',
      sql`not ${t.nacimientoEstimado} or ${t.fechaDeNacimiento} is not null`,
    ),
    check(
      'animales_alta_despues_del_nacimiento',
      sql`${t.fechaDeNacimiento} is null or ${t.fechaDeAlta} >= ${t.fechaDeNacimiento}`,
    ),
    check('animales_madre_no_es_ella', sql`${t.madreId} is null or ${t.madreId} <> ${t.id}`),
    check('animales_padre_no_es_el', sql`${t.padreId} is null or ${t.padreId} <> ${t.id}`),
    check('animales_padre_unico', sql`${t.padreId} is null or ${t.padreExterno} is null`),
    check('animales_nacimiento_con_parto', sql`(${t.origen} = 'nacimiento') = (${t.partoId} is not null)`),
    check('animales_compra_con_compra', sql`(${t.origen} = 'compra') = (${t.compraId} is not null)`),
    check('animales_baja_con_estado', sql`(${t.estado} = 'dado_de_baja') = (${t.bajaId} is not null)`),
  ];
}
