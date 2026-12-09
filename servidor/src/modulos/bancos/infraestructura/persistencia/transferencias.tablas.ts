import { sql } from 'drizzle-orm';
import {
  char,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';
import { restriccionesDeMonedaDeTransferencia } from './restricciones-de-moneda.js';

/**
 * Transferencias entre dos cuentas propias de la misma empresa. No se corrigen:
 * se anulan (junto a sus dos notas en `bancos.movimientos`) y se registra otra.
 */
export const transferencias = esquemaBancos.table(
  'transferencias',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaOrigenId: uuid()
      .references((): AnyPgColumn => cuentasBancarias.id)
      .notNull(),
    cuentaDestinoId: uuid()
      .references((): AnyPgColumn => cuentasBancarias.id)
      .notNull(),
    fecha: date().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** La moneda de cada cuenta; `monto` sale de la origen y `monto_destino` entra a la destino (iguales si la moneda es la misma). */
    monedaOrigen: char({ length: 3 }).notNull().default('GTQ'),
    monedaDestino: char({ length: 3 }).notNull().default('GTQ'),
    montoDestino: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Equivalente de la pata destino menos el de la pata origen (positivo = ganancia). */
    diferencialEnQuetzales: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    /** Concepto de la pata de la cuenta monetaria al pagar una tarjeta o recibir un adelanto; nulo en las demás (lo cuida el dominio). */
    conceptoId: uuid(),
    referencia: text(),
    observaciones: text(),
    /** Número correlativo de la empresa, con `anio_de_numero` si reinicia cada año. */
    numero: integer(),
    anioDeNumero: integer().notNull().default(0),
    anuladaEn: timestamp({ withTimezone: true }),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    index('transferencias_origen_idx').on(t.cuentaOrigenId),
    index('transferencias_destino_idx').on(t.cuentaDestinoId),
    uniqueIndex('transferencias_numero_unico')
      .on(t.empresaId, t.anioDeNumero, t.numero)
      .where(sql`${t.numero} is not null`),
    foreignKey({
      name: 'transferencias_concepto_de_la_empresa_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
    ...restriccionesDeMonedaDeTransferencia(t),
    check('transferencias_monto_positivo', sql`${t.monto} > 0`),
    check('transferencias_cuentas_distintas', sql`${t.cuentaOrigenId} <> ${t.cuentaDestinoId}`),
    politicaPorEmpresa(),
  ],
);
