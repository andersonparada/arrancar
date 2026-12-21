import { boolean, check, date, foreignKey, index, numeric, text, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { ClaseDeMovimiento, TipoDeProvision } from '../../dominio/provisiones/movimiento-de-provision.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { planillas } from './planillas.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

/**
 * Lo que cada planilla aprobada hizo con las provisiones laborales de una relación (`docs/modulos/diseno-planilla.md`
 * §9.3, PL-CT): el devengo del mes, lo que lo pagado por aguinaldo, Bono 14, vacaciones o indemnización cargó contra la
 * provisión (C2) y lo que el finiquito liberó (P-33). Solo se agrega: anular una planilla agrega la reversa, de modo que
 * un reporte o una partida ya cerrados no cambian al volver a calcular. Sin alcance por localidad: lo escriben y lo leen
 * la aprobación (que exige ver todos los recibos) y las funciones de Contabilidad.
 */
export const movimientosDeProvision = esquemaPlanilla.table(
  'movimientos_de_provision',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    planillaId: uuid().notNull(),
    relacionId: uuid().notNull(),
    tipo: text().$type<TipoDeProvision>().notNull(),
    clase: text().$type<ClaseDeMovimiento>().notNull(),
    /** Siempre positivo: el efecto sobre el saldo lo da la clase y `reversa`. */
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** La fecha de devengo de la planilla; la reversa conserva la del original, así una planilla anulada deja de contar siempre. */
    fecha: date({ mode: 'string' }).notNull(),
    /** Deshace el movimiento original de la misma planilla al anularla. */
    reversa: boolean().notNull().default(false),
    /**
     * Si Contabilidad registró este movimiento (`registrar_provisiones`). Con el registro apagado Planilla guarda el
     * movimiento solo para su cómputo del finiquito y la cuadratura contable no lo cuenta.
     */
    contable: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'movimientos_de_provision_planilla_fk',
      columns: [t.planillaId, t.empresaId],
      foreignColumns: [planillas.id, planillas.empresaId],
    }),
    foreignKey({
      name: 'movimientos_de_provision_relacion_fk',
      columns: [t.relacionId, t.empresaId],
      foreignColumns: [relacionesLaborales.id, relacionesLaborales.empresaId],
    }),
    index('movimientos_de_provision_relacion_idx').on(t.empresaId, t.relacionId, t.tipo, t.fecha),
    index('movimientos_de_provision_planilla_idx').on(t.planillaId),
    check(
      'movimientos_de_provision_tipo_valido',
      sql`${t.tipo} in ('aguinaldo', 'bono_14', 'vacaciones', 'indemnizacion')`,
    ),
    check('movimientos_de_provision_clase_valida', sql`${t.clase} in ('devengo', 'cargo', 'liberacion')`),
    check('movimientos_de_provision_monto_positivo', sql`${t.monto} > 0`),
    politicaPorEmpresa(),
  ],
);
