import { sql } from 'drizzle-orm';
import { check, date, index, numeric, text, timestamp, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { largoOpcional } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Cuánto efectivo se contó del dinero guardado y cuánto se esperaba (CXC-DG-C). No se edita ni se anula: si salió mal,
 * se cuenta de nuevo. La fecha y lo esperado los pone el servidor.
 */
export const conteosDeValores = esquemaCuentasPorCobrar.table(
  'conteos_de_valores',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    fecha: date().notNull(),
    contadoEn: timestamp({ withTimezone: true }).notNull(),
    efectivoContado: numeric({ precision: 14, scale: 2 }).notNull(),
    efectivoEsperado: numeric({ precision: 14, scale: 2 }).notNull(),
    diferenciaDeEfectivo: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Solo si contó otra persona que la que lo registra. */
    contadoPor: text(),
    claveDeIdempotencia: uuid(),
    hashDelContenido: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('conteos_de_valores_id_empresa_unico').on(t.id, t.empresaId),
    index('conteos_de_valores_contado_en_idx').on(t.empresaId, t.contadoEn.desc()),
    uniqueIndex('conteos_de_valores_idempotencia_unica')
      .on(t.empresaId, t.claveDeIdempotencia)
      .where(sql`${t.claveDeIdempotencia} is not null`),
    check('conteos_de_valores_contado_no_negativo', sql`${t.efectivoContado} >= 0`),
    check(
      'conteos_de_valores_diferencia_cuadra',
      sql`${t.diferenciaDeEfectivo} = ${t.efectivoContado} - ${t.efectivoEsperado}`,
    ),
    check(
      'conteos_de_valores_idempotencia_completa',
      sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`,
    ),
    largoOpcional('conteos_de_valores_contado_por_largo', t.contadoPor, 150),
    politicaPorEmpresa(),
  ],
);
