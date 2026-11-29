import { sql } from 'drizzle-orm';
import { check, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  CAUSAS_DE_DESCARTE,
  DECISIONES_DE_CHEQUE_ANULADO,
  ESTADOS_DE_DECISION,
  MEDIOS_DEL_PAGO_SUSTITUTO,
  NATURALEZAS_DE_DEUDA,
} from '../../dominio/cheques-de-apertura-anulados.js';

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Las columnas de `cheques_de_apertura_anulados` que usan estas restricciones. */
type T = Record<
  | 'empresaId'
  | 'movimientoId'
  | 'inversoId'
  | 'decision'
  | 'causaDeDescarte'
  | 'proveedorId'
  | 'naturaleza'
  | 'documentoId'
  | 'fecha'
  | 'medioDePago'
  | 'movimientoDePagoId'
  | 'moduloDelPago'
  | 'documentoDelPagoId'
  | 'motivo'
  | 'estado'
  | 'deshechaEn'
  | 'deshechaPor'
  | 'motivoDeDeshacer',
  AnyPgColumn
>;

/** Decisión, causa, proveedor, naturaleza y cargo: lo que cada decisión pide y lo que no admite. */
export const restriccionesDeLaDecision = (t: T) => {
  const conDeuda = sql`(${t.decision} = 'reconocida' or ${t.causaDeDescarte} = 'pagada_antes_del_corte')`;
  return [
    check('cheques_anulados_decision_valida', sql`${t.decision} in (${lista(DECISIONES_DE_CHEQUE_ANULADO)})`),
    check(
      'cheques_anulados_causa_de_su_decision',
      sql`(${t.decision} = 'descartada') = (${t.causaDeDescarte} is not null) and (${t.causaDeDescarte} is null or ${t.causaDeDescarte} in (${lista(CAUSAS_DE_DESCARTE)}))`,
    ),
    check('cheques_anulados_proveedor_de_su_deuda', sql`not ${conDeuda} or ${t.proveedorId} is not null`),
    check(
      'cheques_anulados_naturaleza_de_su_deuda',
      sql`(${conDeuda}) = (${t.naturaleza} is not null) and (${t.naturaleza} is null or ${t.naturaleza} in (${lista(NATURALEZAS_DE_DEUDA)}))`,
    ),
    check(
      'cheques_anulados_cargo_de_su_decision',
      sql`(${t.decision} = 'reconocida') = (${t.documentoId} is not null)`,
    ),
    check(
      'cheques_anulados_motivo_valido',
      sql`char_length(${t.motivo}) between 1 and 500 and ${t.motivo} = btrim(${t.motivo})`,
    ),
  ];
};

/** El pago sustituto de `ya_pagada`: por la cuenta bancaria su movimiento; en efectivo, el documento del módulo. */
export const restriccionesDelPagoSustituto = (t: T) => [
  check(
    'cheques_anulados_medio_de_su_causa',
    sql`(${t.causaDeDescarte} = 'ya_pagada') = (${t.medioDePago} is not null) and (${t.medioDePago} is null or ${t.medioDePago} in (${lista(MEDIOS_DEL_PAGO_SUSTITUTO)}))`,
  ),
  check(
    'cheques_anulados_movimiento_del_pago',
    sql`(${t.medioDePago} = 'cuenta_bancaria') = (${t.movimientoDePagoId} is not null) and ${t.movimientoDePagoId} is distinct from ${t.movimientoId}`,
  ),
  check(
    'cheques_anulados_documento_del_pago',
    sql`(${t.medioDePago} = 'efectivo') = (${t.moduloDelPago} is not null) and (${t.moduloDelPago} is null) = (${t.documentoDelPagoId} is null)`,
  ),
  check(
    'cheques_anulados_modulo_del_pago_valido',
    sql`${t.moduloDelPago} is null or (char_length(${t.moduloDelPago}) between 1 and 60 and ${t.moduloDelPago} = btrim(${t.moduloDelPago}))`,
  ),
];

/** Vigente o deshecha; deshacer se escribe completo (cuándo, quién y por qué) o no se escribe. */
export const restriccionesDelEstado = (t: T) => [
  check('cheques_anulados_estado_valido', sql`${t.estado} in (${lista(ESTADOS_DE_DECISION)})`),
  check(
    'cheques_anulados_deshecha_completa',
    sql`(${t.estado} = 'deshecha') = (${t.deshechaEn} is not null) and (${t.deshechaEn} is not null) = (${t.deshechaPor} is not null) and (${t.deshechaPor} is not null) = (${t.motivoDeDeshacer} is not null)`,
  ),
  check(
    'cheques_anulados_motivo_de_deshacer_valido',
    sql`${t.motivoDeDeshacer} is null or (char_length(${t.motivoDeDeshacer}) between 1 and 500 and ${t.motivoDeDeshacer} = btrim(${t.motivoDeDeshacer}))`,
  ),
];

/** Únicos vigentes (un cheque, una decisión; un pago sustituto, una decisión) y los índices de lista y de llaves. */
export const indicesDeLaDecision = (t: T) => [
  uniqueIndex('cheques_anulados_vigente_unico')
    .on(t.movimientoId)
    .where(sql`${t.estado} = 'vigente'`),
  uniqueIndex('cheques_anulados_pago_vigente_unico')
    .on(t.movimientoDePagoId)
    .where(sql`${t.estado} = 'vigente' and ${t.movimientoDePagoId} is not null`),
  index('cheques_anulados_movimiento_idx').on(t.movimientoId),
  index('cheques_anulados_inverso_idx').on(t.inversoId),
  index('cheques_anulados_lista_idx').on(t.empresaId, t.estado, t.fecha),
  index('cheques_anulados_proveedor_idx')
    .on(t.proveedorId)
    .where(sql`${t.proveedorId} is not null`),
];
