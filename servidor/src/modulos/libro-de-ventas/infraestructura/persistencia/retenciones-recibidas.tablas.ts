import { sql } from 'drizzle-orm';
import { boolean, date, foreignKey, index, numeric, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type {
  ImpuestoRetenido,
  OrigenDeRetencion,
  ReglaDeRetencion,
} from '../../dominio/retenciones/reglas-de-retencion.js';
import {
  indicesDeRetencion,
  llavesDeRetencion,
  restriccionesDeAnulacion,
  restriccionesDeMontos,
  restriccionesDeSaldoInicial,
  restriccionesDeValores,
} from './retenciones-recibidas.restricciones.js';
import { bajasSinCartera } from './bajas-sin-cartera.tablas.js';
import { esquemaLibroDeVentas } from './esquema.tablas.js';

/**
 * Lo que un cliente le retuvo a la empresa, o se espera que le retenga (§5.7): una por documento y regla, con su base,
 * su porcentaje y su monto fijados al registrarse (un cambio de tasa no reescribe el pasado). `documento_id` es nulo
 * solo en las de saldo inicial y de liquidación de tarjeta. El estado que ve el usuario (esperada, con constancia,
 * descontada…) se deduce de las columnas. `cobro_id` no lleva llave: el cobro vive en un módulo que depende de este.
 * `monto_antes_de_notas` guarda lo que valía antes de que una nota de crédito la ajustara en proporción, para poder
 * recalcular exacto al anular la nota.
 */
export const retencionesRecibidas = esquemaLibroDeVentas.table(
  'retenciones_recibidas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    documentoId: uuid(),
    clienteId: uuid().notNull(),
    regla: text().$type<ReglaDeRetencion>().notNull(),
    impuesto: text().$type<ImpuestoRetenido>().notNull(),
    origen: text().$type<OrigenDeRetencion>().notNull(),
    referenciaDeSaldoInicial: text(),
    /** Solo en las de saldo inicial; las demás la leen de su documento, que no cambia. */
    fechaDeSaldoInicial: date(),
    base: numeric({ precision: 14, scale: 2 }).notNull(),
    /** En porcentaje (15.00); nulo en el ISR por escalones. */
    porcentaje: numeric({ precision: 5, scale: 2 }),
    montoPropuesto: numeric({ precision: 14, scale: 2 }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    montoAntesDeNotas: numeric({ precision: 14, scale: 2 }).notNull(),
    motivoDelAjuste: text(),
    esIndebida: boolean().notNull().default(false),
    constanciaId: uuid(),
    periodoDeAplicacion: date().notNull(),
    descontadaEn: date(),
    cobroId: uuid(),
    /** El primer ingreso a la cartera que ya la descontó del cargo (§24.10-L1); nulo en las demás. */
    bajaSinCarteraId: uuid(),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('retenciones_recibidas_id_empresa_unico').on(t.id, t.empresaId),
    ...restriccionesDeValores(t),
    ...restriccionesDeMontos(t),
    ...restriccionesDeSaldoInicial(t),
    ...restriccionesDeAnulacion(t),
    ...llavesDeRetencion(t),
    ...indicesDeRetencion(t),
    foreignKey({
      name: 'retenciones_recibidas_baja_sin_cartera_fk',
      columns: [t.bajaSinCarteraId, t.empresaId],
      foreignColumns: [bajasSinCartera.id, bajasSinCartera.empresaId],
    }),
    index('retenciones_recibidas_baja_sin_cartera_idx')
      .on(t.bajaSinCarteraId, t.empresaId)
      .where(sql`${t.bajaSinCarteraId} is not null`),
    politicaPorEmpresa(),
  ],
);
