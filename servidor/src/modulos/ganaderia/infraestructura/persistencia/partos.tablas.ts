import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  date,
  foreignKey,
  index,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoDeParto, TipoDeParto } from '../../dominio/parto.js';
import type { MotivoDeCierreDeLactancia } from '../../dominio/lactancia.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { colgandoDeLaHembra } from './reproduccion.restricciones.js';
import { reglasDeLactancia, reglasDeParto } from './reproduccion.reglas.js';
import { lotes } from './lotes.tablas.js';
import { servicios } from './servicios.tablas.js';

/** La segunda, para que el destete de camada no pueda decir otra madre que la de su parto. */
const llavesUnicasDeParto = (t: Record<'id' | 'empresaId' | 'madreId', AnyPgColumn>) => [
  unique('partos_id_empresa_unico').on(t.id, t.empresaId),
  unique('partos_id_empresa_madre_unico').on(t.id, t.empresaId, t.madreId),
];

/**
 * El parto de una hembra (`diseno-ganaderia.md` §5.12). Las crías vivas son animales (origen `nacimiento`, con su
 * `parto_id`); los conteos van de 0 a 30 y el máximo por especie lo aplica el dominio. No se borra: se anula, con quién,
 * cuándo y por qué.
 */
export const partos = esquemaGanaderia.table(
  'partos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    madreId: uuid().notNull(),
    fecha: date().notNull(),
    tipo: text().$type<TipoDeParto>().notNull(),
    criasVivas: smallint().notNull(),
    criasMuertas: smallint().notNull(),
    criasMomificadas: smallint().default(0).notNull(),
    servicioId: uuid(),
    loteDeCriasId: uuid(),
    claveDeCaptura: uuid(),
    estado: text().$type<EstadoDeParto>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDeLaHembra('partos', 'madreId', t),
    foreignKey({
      name: 'partos_servicio_fk',
      columns: [t.servicioId, t.empresaId],
      foreignColumns: [servicios.id, servicios.empresaId],
    }),
    foreignKey({
      name: 'partos_lote_de_crias_fk',
      columns: [t.loteDeCriasId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    index('partos_lote_de_crias_idx')
      .on(t.loteDeCriasId)
      .where(sql`${t.loteDeCriasId} is not null`),
    ...llavesUnicasDeParto(t),
    uniqueIndex('partos_madre_fecha_vigente_unico')
      .on(t.madreId, t.fecha)
      .where(sql`${t.estado} = 'vigente'`),
    uniqueIndex('partos_clave_de_captura_unica')
      .on(t.empresaId, t.claveDeCaptura)
      .where(sql`${t.claveDeCaptura} is not null`),
    index('partos_madre_idx').on(t.madreId, t.fecha.desc()),
    ...reglasDeParto(t),
  ],
);

/**
 * La lactancia de una hembra: desde el parto (nulo en la carga inicial) hasta el secado. Dos lactancias de la misma
 * hembra no se traslapan (migración `--custom`; `hasta` nulo es «abierta»).
 */
export const lactancias = esquemaGanaderia.table(
  'lactancias',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    hembraId: uuid().notNull(),
    partoId: uuid(),
    desde: date().notNull(),
    hasta: date(),
    motivoDeCierre: text().$type<MotivoDeCierreDeLactancia>(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDeLaHembra('lactancias', 'hembraId', t),
    foreignKey({
      name: 'lactancias_parto_fk',
      columns: [t.partoId, t.empresaId],
      foreignColumns: [partos.id, partos.empresaId],
    }),
    index('lactancias_hembra_idx').on(t.hembraId, t.desde.desc()),
    index('lactancias_parto_idx')
      .on(t.partoId)
      .where(sql`${t.partoId} is not null`),
    ...reglasDeLactancia(t),
  ],
);
