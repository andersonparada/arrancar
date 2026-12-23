import { sql } from 'drizzle-orm';
import {
  check,
  date,
  jsonb,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import type { DesgloseDelCierre } from '../../../core/contratos/cultivos-cierres.contratos.js';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { fechaDeAnulacionPosterior, restriccionesDeAnulacion } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import type { MetodoDelCierre } from '../../aplicacion/dto/cierre.dto.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  fecha: date().notNull(),
  /** La suma de los cargos del auxiliar, sin restar pérdidas (§3.5). */
  costoReal: numeric({ precision: 14, scale: 2 }).notNull(),
  costoProvisional: numeric({ precision: 14, scale: 2 }).notNull(),
  perdidas: numeric({ precision: 14, scale: 2 }).notNull(),
  /** Con signo: costo real menos lo provisional ya cosechado y menos las pérdidas. */
  diferencia: numeric({ precision: 14, scale: 2 }).notNull(),
  /** Lo que fue a Inventarios (con signo); lo que no se pudo asignar sin pasar del valor neto es el deterioro posible. */
  ajustado: numeric({ precision: 14, scale: 2 }).notNull(),
  deterioro: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  absorbido: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  aResultados: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  /** Los precios de referencia con que se repartió un artículo al que los cortes no copiaron precio (finca o catálogo). */
  preciosDeReferencia: jsonb()
    .$type<Array<{ articuloId: string; origen: 'anotado' | 'catalogo'; precio: string }>>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  /** El método con que se midió el costo conjunto (rastro de auditoría, NIIF para las Pymes 10.7 y 13.10); nunca se cambia. */
  coproductoAparte: text().$type<MetodoDelCierre['coproductoAparte']>().notNull().default('equivalente_por_valor'),
  subproductoAparte: text().$type<MetodoDelCierre['subproductoAparte']>().notNull().default('valor_neto_con_tope'),
  sinProduccionEsperada: text().$type<MetodoDelCierre['sinProduccionEsperada']>().notNull().default('avisar'),
  /** De dónde salieron esos tres valores: la copia del ciclo, la configuración vigente al cerrar o el relleno de la migración. */
  origenDelMetodo: text().$type<MetodoDelCierre['origen']>().notNull().default('vigente_al_cerrar'),
  /** El costo adicional y la rebaja de costo que pidió el cierre a Inventarios (cada uno, si hubo). */
  documentoAdicionalId: uuid(),
  documentoDeRebajaId: uuid(),
  /** A qué entradas y salidas fue cada centavo (lo que anunció el cierre y repite la reapertura); nulo en los anteriores. */
  desglose: jsonb().$type<DesgloseDelCierre>(),
  estado: text().$type<'vigente' | 'revertido'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'cierres_de_ciclo_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'cierres_de_ciclo_adicional_fk',
    columns: [t.documentoAdicionalId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'cierres_de_ciclo_rebaja_fk',
    columns: [t.documentoDeRebajaId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('cierres_de_ciclo_estado_valido', sql`${t.estado} in ('vigente', 'revertido')`),
  check(
    'cierres_de_ciclo_diferencia_valida',
    sql`${t.diferencia} = ${t.costoReal} - ${t.costoProvisional} - ${t.perdidas}`,
  ),
  check(
    'cierres_de_ciclo_montos_validos',
    sql`${t.costoReal} >= 0 and ${t.costoProvisional} >= 0 and ${t.perdidas} >= 0`,
  ),
  check('cierres_de_ciclo_deterioro_valido', sql`${t.deterioro} >= 0`),
  check(
    'cierres_de_ciclo_metodo_valido',
    sql`${t.coproductoAparte} in ('equivalente_por_valor', 'valor_neto', 'rechazar')
      and ${t.subproductoAparte} in ('valor_neto_con_tope', 'sin_valor', 'rechazar')
      and ${t.sinProduccionEsperada} in ('avisar', 'bloquear')
      and ${t.origenDelMetodo} in ('copia_del_ciclo', 'vigente_al_cerrar', 'relleno_por_migracion')`,
  ),
  ...restriccionesDeAnulacion('cierres_de_ciclo', t, 'revertido'),
  fechaDeAnulacionPosterior('cierres_de_ciclo', t),
];

/**
 * El cierre de un ciclo con lo que liquidó (`diseno-cultivos.md` §3.6 y §5.15): la diferencia entre el costo real y lo
 * provisional ya cosechado, y lo que Inventarios respondió. Reabrir lo marca `revertido`. Solo uno vigente por ciclo.
 */
export const cierresDeCiclo = esquemaCultivos.table('cierres_de_ciclo', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  unique('cierres_de_ciclo_id_empresa_unico').on(t.id, t.empresaId),
  // Destino de la llave de `deterioro_por_salida`.
  unique('cierres_de_ciclo_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  uniqueIndex('cierres_de_ciclo_uno_vigente_por_ciclo')
    .on(t.cicloId)
    .where(sql`${t.estado} = 'vigente'`),
  index('cierres_de_ciclo_ciclo_idx').on(t.cicloId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
