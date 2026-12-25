import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  DESTINOS_DEL_FALTANTE,
  TIPOS_DE_AJUSTE_DE_CONTEO,
  type DestinoDelFaltante,
  type EstadoDeAjusteDeConteo,
  type TipoDeAjusteDeConteo,
} from '../../dominio/conteos/tipos-de-ajuste.js';
import { columnasDeAnulacion, largo, lista, restriccionesDeAnulacion, type Cols } from './compartido.js';
import { conteosDeValores } from './conteos-de-valores.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'conteoId'
  | 'fecha'
  | 'tipo'
  | 'monto'
  | 'destinoDelFaltante'
  | 'motivo'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;

const llavesEIndices = (t: T) => [
  foreignKey({
    name: 'ajustes_de_conteo_conteo_fk',
    columns: [t.conteoId, t.empresaId],
    foreignColumns: [conteosDeValores.id, conteosDeValores.empresaId],
  }),
  unique('ajustes_de_conteo_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('ajustes_de_conteo_uno_por_tipo')
    .on(t.conteoId, t.tipo)
    .where(sql`${t.estado} = 'vigente'`),
  uniqueIndex('ajustes_de_conteo_saldo_inicial_unico')
    .on(t.empresaId)
    .where(sql`${t.tipo} = 'saldo_inicial' and ${t.estado} = 'vigente'`),
  index('ajustes_de_conteo_conteo_idx').on(t.conteoId),
  index('ajustes_de_conteo_fecha_idx').on(t.empresaId, t.fecha),
];

const restricciones = (t: T) => [
  check('ajustes_de_conteo_tipo_valido', sql`${t.tipo} in (${lista(TIPOS_DE_AJUSTE_DE_CONTEO)})`),
  check('ajustes_de_conteo_monto_positivo', sql`${t.monto} > 0`),
  check(
    'ajustes_de_conteo_destino_del_faltante',
    sql`(${t.tipo} = 'faltante') = (${t.destinoDelFaltante} is not null)
      and (${t.destinoDelFaltante} is null or ${t.destinoDelFaltante} in (${lista(DESTINOS_DEL_FALTANTE)}))`,
  ),
  check('ajustes_de_conteo_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  check(
    'ajustes_de_conteo_fecha_de_anulacion_coherente',
    sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null)
      and (${t.fechaDeAnulacion} is null or ${t.fechaDeAnulacion} >= ${t.fecha})`,
  ),
  largo('ajustes_de_conteo_motivo_largo', t.motivo, 300),
  ...restriccionesDeAnulacion('ajustes_de_conteo', t, 'anulado'),
];

/**
 * La diferencia de un conteo, explicada (CXC-DG-C). Una diferencia a favor puede repartirse entre dinero del dueño y
 * sobrante, por eso hay uno vigente por conteo y tipo. Nunca se borra: se anula.
 */
export const ajustesDeConteo = esquemaCuentasPorCobrar.table(
  'ajustes_de_conteo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    conteoId: uuid().notNull(),
    /** La del conteo: en ella cuenta para el saldo. */
    fecha: date().notNull(),
    tipo: text().$type<TipoDeAjusteDeConteo>().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    destinoDelFaltante: text().$type<DestinoDelFaltante>(),
    motivo: text().notNull(),
    estado: text().$type<EstadoDeAjusteDeConteo>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llavesEIndices(t), ...restricciones(t), politicaPorEmpresa()],
);
