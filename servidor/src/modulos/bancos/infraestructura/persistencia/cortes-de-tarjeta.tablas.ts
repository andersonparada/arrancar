import { sql } from 'drizzle-orm';
import { check, date, foreignKey, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';

/**
 * El estado de cuenta de una tarjeta de crédito: lo que dice el emisor al cortar. Registrarlo no exige conciliar; sirve
 * para el aviso de pago. Que la cuenta sea tarjeta lo cuida el dominio.
 */
export const cortesDeTarjeta = esquemaBancos.table(
  'cortes_de_tarjeta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaBancariaId: uuid().notNull(),
    fechaDeCorte: date().notNull(),
    fechaLimiteDePago: date().notNull(),
    /** Transcrito como lo dice el emisor: positivo = a cargo de la empresa. */
    saldoAlCorte: numeric({ precision: 14, scale: 2 }).notNull(),
    pagoMinimo: numeric({ precision: 14, scale: 2 }),
    /** El pago que evita intereses. */
    pagoDeContado: numeric({ precision: 14, scale: 2 }),
    /** El estado de cuenta (PDF o foto); lo pone siempre el servidor, nunca el cliente. */
    archivoId: uuid().references(() => archivos.id),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('cortes_de_tarjeta_cuenta_fecha_unico').on(t.cuentaBancariaId, t.fechaDeCorte),
    unique('cortes_de_tarjeta_archivo_unico').on(t.archivoId),
    foreignKey({
      name: 'cortes_de_tarjeta_cuenta_de_la_empresa_fk',
      columns: [t.cuentaBancariaId, t.empresaId],
      foreignColumns: [cuentasBancarias.id, cuentasBancarias.empresaId],
    }),
    check('cortes_de_tarjeta_limite_desde_el_corte', sql`${t.fechaLimiteDePago} >= ${t.fechaDeCorte}`),
    check('cortes_de_tarjeta_pago_minimo_valido', sql`${t.pagoMinimo} is null or ${t.pagoMinimo} >= 0`),
    check('cortes_de_tarjeta_pago_de_contado_valido', sql`${t.pagoDeContado} is null or ${t.pagoDeContado} >= 0`),
    check(
      'cortes_de_tarjeta_observaciones_validas',
      sql`${t.observaciones} is null or char_length(${t.observaciones}) between 1 and 500`,
    ),
    politicaPorEmpresa(),
  ],
);
