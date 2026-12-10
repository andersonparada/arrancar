import {
  boolean,
  char,
  index,
  numeric,
  smallint,
  text,
  type AnyPgColumn,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { TipoDeCuenta } from '../../dominio/datos-de-tarjeta.js';
import { esquemaBancos } from './esquema.tablas.js';
import { bancos } from './bancos.tablas.js';
import { restriccionesDeTarjeta } from './restricciones-de-tarjeta.js';

/** Las cuentas bancarias de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const cuentasBancarias = esquemaBancos.table(
  'cuentas_bancarias',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    bancoId: uuid()
      .references((): AnyPgColumn => bancos.id)
      .notNull(),
    numero: text().notNull(),
    /** Sin separadores y en mayúsculas; lo llena el repositorio y solo sirve para la unicidad. */
    numeroNormalizado: text().notNull(),
    tipo: text().$type<TipoDeCuenta>().notNull(),
    /** Solo tarjeta de crédito: el límite avisa, no bloquea (no hay sobregiro). */
    limiteDeCredito: numeric({ precision: 14, scale: 2 }),
    /** Solo tarjeta: referencias para proponer el corte y la fecha límite de pago. */
    diaDeCorte: smallint(),
    diasParaPagar: smallint(),
    /** Obligatorio en tarjeta; el número completo de la tarjeta nunca se guarda (lo rechaza el dominio). */
    ultimos4: char('ultimos_4', { length: 4 }),
    /** La tarjeta en la otra moneda de una tarjeta bimonetaria; el dominio exige mismo emisor y otra moneda. */
    tarjetaPrincipalId: uuid().references((): AnyPgColumn => cuentasBancarias.id),
    /** La moneda de la cuenta (multimoneda); solo cambia mientras no tenga movimientos (la llave compuesta de los movimientos lo impide). */
    moneda: char({ length: 3 })
      .notNull()
      .default('GTQ')
      .references(() => monedas.codigo),
    observaciones: text(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('cuentas_bancarias_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    unique('cuentas_bancarias_numero_por_banco_unico').on(t.empresaId, t.bancoId, t.numeroNormalizado),
    index('cuentas_bancarias_banco_idx').on(t.bancoId),
    /** Para las llaves compuestas con la empresa (cortes de tarjeta y Ventas y cobros). */
    unique('cuentas_bancarias_id_empresa_unico').on(t.id, t.empresaId),
    /** Destino de las llaves compuestas con la moneda (movimientos y transferencias). */
    unique('cuentas_bancarias_id_moneda_unico').on(t.id, t.moneda),
    index('cuentas_bancarias_moneda_idx').on(t.empresaId, t.moneda),
    ...restriccionesDeTarjeta(t),
    politicaPorEmpresa(),
  ],
);
