import { boolean, jsonb, numeric, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { BaseDePorcentaje, FormaDeCalculo } from '../../dominio/datos-de-concepto.js';
import type { Naturaleza, TipoDeConcepto } from '../../dominio/naturalezas.js';
import { reglasDeConcepto, unicosDeConcepto } from './conceptos.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * El catálogo de conceptos de cada empresa (`docs/modulos/diseno-planilla.md` §5.6): clases de pago, descuento, aporte
 * y provisión. De la naturaleza salen las afectaciones, que se copian a sus columnas (el cálculo lee columnas). Los
 * conceptos de ley llevan `clave_de_sistema`. La fórmula acotada (columnas `formula*`) la llena el paso PL-2.
 */
export const conceptos = esquemaPlanilla.table(
  'conceptos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    codigo: text().notNull(),
    nombre: text().notNull(),
    nombreEnRecibo: text(),
    tipo: text().$type<TipoDeConcepto>().notNull(),
    naturaleza: text().$type<Naturaleza>().notNull(),
    claveDeSistema: text(),
    formaDeCalculo: text().$type<FormaDeCalculo>().notNull(),
    referenciaDeProductividad: text(),
    usaAfiliacion: boolean().notNull().default(false),
    valor: numeric({ precision: 14, scale: 4 }),
    proporcional: boolean().notNull().default(true),
    baseDePorcentaje: text().$type<BaseDePorcentaje>(),
    unidad: text(),
    formula: jsonb(),
    formulaTexto: text(),
    afectaSeguridadSocial: boolean().notNull(),
    afectaIsr: boolean().notNull(),
    afectaIndemnizacion: boolean().notNull(),
    afectaAguinaldoBono14: boolean().notNull(),
    afectaVacaciones: boolean().notNull(),
    cuentaParaMinimo: boolean().notNull(),
    afectaBaseEmbargable: boolean().notNull().default(false),
    afectacionesAjustadas: boolean().notNull().default(false),
    motivoDeAjuste: text(),
    ordenEnRecibo: smallint().notNull(),
    imprimir: boolean().notNull().default(true),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...unicosDeConcepto(t), ...reglasDeConcepto(t), politicaPorEmpresa()],
);
