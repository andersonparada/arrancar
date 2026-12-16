import { date, foreignKey, index, jsonb, numeric, smallint, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { MetodoDeComputo, PrestacionDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { reglasDeComputo } from './computos-de-finiquito.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { recibos } from './recibos.tablas.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull();
const dias = () => numeric({ precision: 6, scale: 2 });

/**
 * Cómo se calculó cada prestación del finiquito de un recibo (`docs/modulos/diseno-planilla.md` §23.4.4 y §23.7.5): una
 * fila por recibo, prestación y período de aguinaldo o Bono 14. Se reescribe al recalcular (`delete` + `insert`, solo en
 * borrador o calculada). El alcance de localidad y de grupo se copia del recibo (S4). `salario_usado` y
 * `salario_alternativo` guardan, con aguinaldo y Bono 14, el monto del período antes del porcentaje y, con vacaciones,
 * el salario diario.
 */
export const computosDeFiniquito = esquemaPlanilla.table(
  'computos_de_finiquito',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    reciboId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    prestacion: text().$type<PrestacionDeFiniquito>().notNull(),
    /** Primer día del período de aguinaldo (1 de diciembre) o de Bono 14 (1 de julio); nulo con vacaciones. */
    periodoDePrestacion: date({ mode: 'string' }),
    computoDesde: date({ mode: 'string' }).notNull(),
    computoHasta: date({ mode: 'string' }).notNull(),
    diasComputados: numeric({ precision: 6, scale: 2 }).notNull(),
    ventanaDesde: date({ mode: 'string' }).notNull(),
    ventanaHasta: date({ mode: 'string' }).notNull(),
    metodo: text().$type<MetodoDeComputo>().notNull(),
    baseDeLaVentana: dinero(),
    salarioUsado: dinero(),
    salarioAlternativo: numeric({ precision: 14, scale: 2 }),
    divisorAnual: smallint().notNull(),
    diasDeDerecho: dias(),
    diasGozados: dias(),
    diasPendientesIniciales: dias(),
    calculado: dinero(),
    yaPagado: dinero(),
    monto: dinero(),
    provisionado: dinero(),
    parametros: jsonb().$type<Record<string, string | number | boolean>>().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'computos_de_finiquito_recibo_fk',
      columns: [t.reciboId, t.localidadId, t.grupoDePagoId, t.empresaId],
      foreignColumns: [recibos.id, recibos.localidadId, recibos.grupoDePagoId, recibos.empresaId],
    }).onDelete('cascade'),
    unique('computos_de_finiquito_unico').on(t.reciboId, t.prestacion, t.periodoDePrestacion).nullsNotDistinct(),
    index('computos_de_finiquito_recibo_idx').on(t.reciboId, t.localidadId, t.grupoDePagoId),
    ...reglasDeComputo(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
