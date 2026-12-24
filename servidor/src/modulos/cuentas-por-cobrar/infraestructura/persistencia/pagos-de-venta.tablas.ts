import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { cajas, type ClaseDeCaja } from './cajas.tablas.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { checkDeDevueltoCon, largoOpcional, type Cols } from './compartido.js';
import type { MedioDeRegreso } from '../../dominio/devolucion-de-venta-directa.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { turnos } from './turnos.tablas.js';
import { firmaPropia } from './firma-propia.js';
import { seVeSiSeVeSuVenta, ventas } from './ventas.tablas.js';

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'ventaId'
  | 'cajaId'
  | 'turnoId'
  | 'claseDeCaja'
  | 'medioId'
  | 'monto'
  | 'recibido'
  | 'vuelto'
  | 'referencia'
  | 'bancoDelCheque'
  | 'vigente'
  | 'referenciaDeDevolucion'
  | 'recibioLaDevolucion'
  | 'devueltoCon'
>;

const llaves = (t: T) => [
  foreignKey({
    name: 'pagos_de_venta_venta_fk',
    columns: [t.ventaId, t.cajaId, t.empresaId],
    foreignColumns: [ventas.id, ventas.cajaId, ventas.empresaId],
  }),
  foreignKey({
    name: 'pagos_de_venta_turno_fk',
    columns: [t.turnoId, t.cajaId, t.empresaId],
    foreignColumns: [turnos.id, turnos.cajaId, turnos.empresaId],
  }),
  foreignKey({
    name: 'pagos_de_venta_caja_fk',
    columns: [t.cajaId, t.empresaId, t.claseDeCaja],
    foreignColumns: [cajas.id, cajas.empresaId, cajas.clase],
  }),
  foreignKey({
    name: 'pagos_de_venta_medio_fk',
    columns: [t.medioId, t.empresaId],
    foreignColumns: [mediosDePago.id, mediosDePago.empresaId],
  }),
];

const checks = (t: T) => [
  check('pagos_de_venta_turno_segun_la_caja', sql`(${t.claseDeCaja} = 'con_turno') = (${t.turnoId} is not null)`),
  check('pagos_de_venta_monto_positivo', sql`${t.monto} > 0`),
  check(
    'pagos_de_venta_vuelto_cuadra',
    sql`(${t.recibido} is null and ${t.vuelto} is null) or (${t.vuelto} = ${t.recibido} - ${t.monto} and ${t.vuelto} >= 0)`,
  ),
  largoOpcional('pagos_de_venta_referencia_larga', t.referencia, 60),
  largoOpcional('pagos_de_venta_banco_del_cheque_largo', t.bancoDelCheque, 60),
  largoOpcional('pagos_de_venta_referencia_de_devolucion_larga', t.referenciaDeDevolucion, 60),
  largoOpcional('pagos_de_venta_recibio_la_devolucion_largo', t.recibioLaDevolucion, 100),
  checkDeDevueltoCon('pagos_de_venta_devuelto_con', t.devueltoCon),
  check(
    'pagos_de_venta_devuelto_con_segun_la_vigencia',
    sql`(${t.devueltoCon} is not null) = (${t.claseDeCaja} = 'directa' and not ${t.vigente})`,
  ),
  check(
    'pagos_de_venta_devolucion_solo_de_la_directa',
    sql`num_nonnulls(${t.referenciaDeDevolucion}, ${t.recibioLaDevolucion}) = 0 or (${t.claseDeCaja} = 'directa' and not ${t.vigente})`,
  ),
];

/**
 * Cómo se pagó una venta (§9.10): un renglón por medio. `vuelto` es lo entregado de más en efectivo. Con un medio de
 * clase cheque, el dominio exige la referencia (número) y el banco (§24.10-A4). El cobro de cartera que nace de un
 * pago mixto apunta a este renglón desde `cobros`, no al revés (§24.8-L). Nunca se borra: `vigente` pasa a falso al
 * anular la venta.
 */
export const pagosDeVenta = esquemaCuentasPorCobrar.table(
  'pagos_de_venta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    turnoId: uuid(),
    claseDeCaja: text().$type<ClaseDeCaja>().notNull(),
    medioId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    recibido: numeric({ precision: 14, scale: 2 }),
    vuelto: numeric({ precision: 14, scale: 2 }),
    referencia: text(),
    bancoDelCheque: text(),
    /** Al anular una venta directa: con qué referencia se devolvió y quién recibió el dinero (§24.8-M.2). */
    referenciaDeDevolucion: text(),
    recibioLaDevolucion: text(),
    devueltoCon: text().$type<MedioDeRegreso>(),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    unique('pagos_de_venta_id_empresa_unico').on(t.id, t.empresaId),
    unique('pagos_de_venta_id_caja_empresa_unico').on(t.id, t.cajaId, t.empresaId),
    index('pagos_de_venta_venta_idx').on(t.ventaId),
    index('pagos_de_venta_turno_medio_idx')
      .on(t.turnoId, t.medioId)
      .where(sql`${t.vigente}`),
    index('pagos_de_venta_medio_idx').on(t.medioId),
    ...checks(t),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', seVeSiSeVeSuVenta('pagos_de_venta')),
    firmaPropia(),
  ],
);
