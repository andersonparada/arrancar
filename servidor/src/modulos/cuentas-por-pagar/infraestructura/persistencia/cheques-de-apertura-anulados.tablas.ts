import { date, foreignKey, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import type {
  CausaDeDescarte,
  DecisionDeChequeAnulado,
  EstadoDeDecision,
  MedioDelPagoSustituto,
  NaturalezaDeDeuda,
} from '../../dominio/cheques-de-apertura-anulados.js';
import {
  indicesDeLaDecision,
  restriccionesDeLaDecision,
  restriccionesDelEstado,
  restriccionesDelPagoSustituto,
} from './cheques-de-apertura-anulados.restricciones.js';
import { documentos } from './documentos.tablas.js';
import { esquemaCuentasPorPagar } from './esquema.tablas.js';

/**
 * La decisión de la bandeja sobre un cheque de apertura anulado (una por cheque; deshacerla deja historia). Reconocer
 * crea un cargo con origen `cheque_de_apertura_anulado`; descartar lleva su causa. `ya_pagada` liga el movimiento del
 * pago sustituto (cuenta bancaria) o el documento del módulo que pagó (efectivo). La lista de pendientes no es tabla:
 * son los cheques revertidos sin decisión vigente.
 */
export const chequesDeAperturaAnulados = esquemaCuentasPorPagar.table(
  'cheques_de_apertura_anulados',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** El cheque de apertura anulado. */
    movimientoId: uuid().notNull(),
    /** El inverso que Bancos creó al anularlo. */
    inversoId: uuid().notNull(),
    decision: text().$type<DecisionDeChequeAnulado>().notNull(),
    causaDeDescarte: text().$type<CausaDeDescarte>(),
    /** Obligatorio al reconocer y en `pagada_antes_del_corte`. */
    proveedorId: uuid(),
    /** Obligatoria en las mismas dos decisiones (P-5); sin valor por omisión. */
    naturaleza: text().$type<NaturalezaDeDeuda>(),
    /** El cargo que crea reconocer la deuda. */
    documentoId: uuid(),
    /** La del inverso; en `ya_pagada` la del pago sustituto; en `prescrita` la que eligió el usuario. */
    fecha: date().notNull(),
    medioDePago: text().$type<MedioDelPagoSustituto>(),
    /** `ya_pagada` por cuenta bancaria: el cheque o la nota de débito de Bancos con que se pagó. */
    movimientoDePagoId: uuid(),
    /** `ya_pagada` en efectivo: el módulo y el documento que pagó (sin llave: el módulo puede estar apagado). */
    moduloDelPago: text(),
    documentoDelPagoId: uuid(),
    motivo: text().notNull(),
    estado: text().$type<EstadoDeDecision>().notNull().default('vigente'),
    deshechaEn: timestamp({ withTimezone: true }),
    deshechaPor: uuid(),
    motivoDeDeshacer: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({ name: 'cheques_anulados_movimiento_fk', columns: [t.movimientoId], foreignColumns: [movimientos.id] }),
    foreignKey({ name: 'cheques_anulados_inverso_fk', columns: [t.inversoId], foreignColumns: [movimientos.id] }),
    foreignKey({
      name: 'cheques_anulados_pago_fk',
      columns: [t.movimientoDePagoId],
      foreignColumns: [movimientos.id],
    }),
    foreignKey({ name: 'cheques_anulados_proveedor_fk', columns: [t.proveedorId], foreignColumns: [proveedores.id] }),
    // El cargo es de la misma empresa y del mismo proveedor de la decisión.
    foreignKey({
      name: 'cheques_anulados_documento_fk',
      columns: [t.documentoId, t.empresaId, t.proveedorId],
      foreignColumns: [documentos.id, documentos.empresaId, documentos.proveedorId],
    }),
    unique('cheques_anulados_documento_unico').on(t.documentoId),
    ...restriccionesDeLaDecision(t),
    ...restriccionesDelPagoSustituto(t),
    ...restriccionesDelEstado(t),
    ...indicesDeLaDecision(t),
    politicaPorEmpresa(),
  ],
);
