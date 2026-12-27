import { sql } from 'drizzle-orm';
import { index, unique, uniqueIndex } from 'drizzle-orm/pg-core';
import type { Columnas } from './animales.restricciones.js';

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
