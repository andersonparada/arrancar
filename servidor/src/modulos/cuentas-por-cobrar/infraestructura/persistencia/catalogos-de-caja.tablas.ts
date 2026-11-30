import { sql } from 'drizzle-orm';
import { boolean, check, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { largo, lista } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

export const CLAVES_DE_MEDIO_DE_SISTEMA = ['efectivo', 'tarjeta', 'transferencia', 'cheque'] as const;
export type ClaveDeMedioDeSistema = (typeof CLAVES_DE_MEDIO_DE_SISTEMA)[number];

/**
 * Cómo se paga: efectivo, tarjeta, transferencia, cheque y los que la empresa agregue. Los cuatro de sistema se
 * siembran de forma perezosa (§9.2) y se reconocen por `clave_de_sistema`. `es_efectivo` decide si cuenta en el arqueo.
 */
export const mediosDePago = esquemaCuentasPorCobrar.table(
  'medios_de_pago',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    claveDeSistema: text().$type<ClaveDeMedioDeSistema>(),
    esEfectivo: boolean().notNull().default(false),
    pideReferencia: boolean().notNull().default(false),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('medios_de_pago_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('medios_de_pago_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    uniqueIndex('medios_de_pago_clave_unica')
      .on(t.empresaId, t.claveDeSistema)
      .where(sql`${t.claveDeSistema} is not null`),
    largo('medios_de_pago_nombre_largo', t.nombre, 60),
    check(
      'medios_de_pago_clave_valida',
      sql`${t.claveDeSistema} is null or ${t.claveDeSistema} in (${lista(CLAVES_DE_MEDIO_DE_SISTEMA)})`,
    ),
    politicaPorEmpresa(),
  ],
);

export type TipoDeConceptoDeCaja = 'ingreso' | 'gasto';

/** Para qué se mueve efectivo en la caja fuera de una venta («Compras menores», «Servicios», «Otros»; sin rubro). */
export const conceptosDeCaja = esquemaCuentasPorCobrar.table(
  'conceptos_de_caja',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    tipo: text().$type<TipoDeConceptoDeCaja>().notNull(),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('conceptos_de_caja_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('conceptos_de_caja_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    largo('conceptos_de_caja_nombre_largo', t.nombre, 80),
    check('conceptos_de_caja_tipo_valido', sql`${t.tipo} in ('ingreso', 'gasto')`),
    politicaPorEmpresa(),
  ],
);
