import { sql } from 'drizzle-orm';
import {
  date,
  foreignKey,
  type AnyPgColumn,
  type ExtraConfigColumn,
  index,
  numeric,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { SinDestetados } from '../../dominio/destete-de-camada.js';
import type { EstadoDeRegistro } from '../../dominio/tipos-de-salida.js';
import { reglasDeDesteteDeCamada } from './destetes-de-camada.reglas.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { lotes } from './lotes.tablas.js';
import { partos } from './partos.tablas.js';
import { colgandoDeLaHembra } from './reproduccion.restricciones.js';

type Columnas = Record<
  'partoId' | 'empresaId' | 'madreId' | 'loteDeOrigenId' | 'loteDeDestinoId' | 'fecha' | 'claveDeCaptura' | 'estado',
  AnyPgColumn
>;

/** La llave del parto lleva la madre: de ella depende la RLS. */
const llavesDelDestete = (t: Columnas) => [
  foreignKey({
    name: 'destetes_de_camada_parto_fk',
    columns: [t.partoId, t.empresaId, t.madreId],
    foreignColumns: [partos.id, partos.empresaId, partos.madreId],
  }),
  foreignKey({
    name: 'destetes_de_camada_lote_de_origen_fk',
    columns: [t.loteDeOrigenId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'destetes_de_camada_lote_de_destino_fk',
    columns: [t.loteDeDestinoId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
];

const indicesDelDestete = (t: Columnas & { fecha: ExtraConfigColumn }) => [
  uniqueIndex('destetes_de_camada_parto_vigente_unico')
    .on(t.partoId)
    .where(sql`${t.estado} = 'vigente'`),
  uniqueIndex('destetes_de_camada_clave_unica').on(t.empresaId, t.claveDeCaptura),
  index('destetes_de_camada_madre_idx').on(t.madreId, t.fecha.desc()),
  index('destetes_de_camada_origen_idx')
    .on(t.loteDeOrigenId)
    .where(sql`${t.loteDeOrigenId} is not null`),
  index('destetes_de_camada_destino_idx')
    .on(t.loteDeDestinoId)
    .where(sql`${t.loteDeDestinoId} is not null`),
];

/**
 * El destete de la camada de una cerda (`planes-2026-12-26/GAN-HC.md` §3): uno vigente por parto. Los lechones pasan a
 * `destetado` con dos filas del libro unidas por `par_id` (sin llave: no es único allá). Con cero cabezas dice por qué.
 * No se borra: se anula. Se ve y se escribe por empresa y por la finca de la cerda.
 */
export const destetesDeCamada = esquemaGanaderia.table(
  'destetes_de_camada',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    madreId: uuid().notNull(),
    partoId: uuid().notNull(),
    fecha: date().notNull(),
    cabezas: smallint().notNull(),
    pesoTotalKg: numeric({ precision: 8, scale: 2 }),
    sinDestetados: text().$type<SinDestetados>(),
    loteDeOrigenId: uuid(),
    loteDeDestinoId: uuid(),
    parId: uuid(),
    claveDeCaptura: uuid().notNull(),
    estado: text().$type<EstadoDeRegistro>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDeLaHembra('destetes_de_camada', 'madreId', t),
    ...llavesDelDestete(t),
    ...indicesDelDestete(t),
    ...reglasDeDesteteDeCamada(t),
  ],
);
