import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, text, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import {
  CLASES_CON_CUENTA,
  CLASES_CON_MOTIVO,
  CLASES_DE_LIQUIDACION,
  MOMENTOS_DE_LIQUIDACION,
  MOTIVOS_SIN_CONTRAPRESTACION,
  type ClaseDeLiquidacion,
  type MomentoDeLiquidacion,
  type MotivoSinContraprestacion,
} from '../../dominio/liquidacion/clases-de-liquidacion.js';
import { documentos } from './documentos.tablas.js';
import { esquemaLibroDeVentas } from './esquema.tablas.js';

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

type Columnas = Record<
  'momento' | 'clase' | 'monto' | 'cuentaBancariaId' | 'referencia' | 'motivoSinContraprestacion' | 'motivo',
  AnyPgColumn
>;

const restricciones = (t: Columnas) => [
  check('liquidaciones_momento_valido', sql`${t.momento} in (${lista(MOMENTOS_DE_LIQUIDACION)})`),
  check('liquidaciones_clase_valida', sql`${t.clase} in (${lista(CLASES_DE_LIQUIDACION)})`),
  check('liquidaciones_monto_positivo', sql`${t.monto} > 0`),
  check(
    'liquidaciones_cuenta_solo_en_banco',
    sql`${t.cuentaBancariaId} is null or ${t.clase} in (${lista(CLASES_CON_CUENTA)})`,
  ),
  check(
    'liquidaciones_referencia_largo',
    sql`${t.referencia} is null or char_length(btrim(${t.referencia})) between 1 and 100`,
  ),
  check(
    'liquidaciones_motivo_sin_contraprestacion_valido',
    sql`(${t.clase} = 'sin_contraprestacion') = (${t.motivoSinContraprestacion} is not null)
      and (${t.motivoSinContraprestacion} is null or ${t.motivoSinContraprestacion} in (${lista(MOTIVOS_SIN_CONTRAPRESTACION)}))`,
  ),
  check(
    'liquidaciones_motivo_largo',
    sql`(${t.motivo} is null or char_length(btrim(${t.motivo})) between 1 and 300)
      and (${t.motivo} is not null or ${t.clase} not in (${lista(CLASES_CON_MOTIVO)}))`,
  ),
];

/**
 * Cómo se liquidó un documento sin destino y, al anularlo, la contrapartida (`docs/modulos/diseno-ventas-y-caja.md`
 * §24.10-L): una fila por clase y cuenta. Sin `update` ni `delete` para la aplicación: corregir una liquidación es
 * anular el documento, y se borran solo con su documento (`on delete cascade`). Qué clase corresponde a cada tipo de
 * documento y que la suma cuadre lo cuida el dominio, con la fila del documento bloqueada: el tipo vive en `documentos`.
 */
export const liquidacionesDeDocumento = esquemaLibroDeVentas.table(
  'liquidaciones_de_documento',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoId: uuid().notNull(),
    momento: text().$type<MomentoDeLiquidacion>().notNull().default('registro'),
    clase: text().$type<ClaseDeLiquidacion>().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Con Bancos activo, la cuenta de `contado_banco` y `devuelto_banco`; sin Bancos queda nula. */
    cuentaBancariaId: uuid(),
    referencia: text(),
    motivoSinContraprestacion: text().$type<MotivoSinContraprestacion>(),
    motivo: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...restricciones(t),
    unique('liquidaciones_de_documento_id_empresa_unico').on(t.id, t.empresaId),
    unique('liquidaciones_de_documento_unico')
      .on(t.documentoId, t.momento, t.clase, t.cuentaBancariaId)
      .nullsNotDistinct(),
    foreignKey({
      name: 'liquidaciones_de_documento_documento_fk',
      columns: [t.documentoId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'liquidaciones_de_documento_cuenta_fk',
      columns: [t.cuentaBancariaId, t.empresaId],
      foreignColumns: [cuentasBancarias.id, cuentasBancarias.empresaId],
    }),
    index('liquidaciones_de_documento_clase_idx').on(t.empresaId, t.clase),
    index('liquidaciones_de_documento_cuenta_idx')
      .on(t.cuentaBancariaId)
      .where(sql`${t.cuentaBancariaId} is not null`),
    politicaPorEmpresa(),
  ],
);
