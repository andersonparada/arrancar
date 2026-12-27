import { sql } from 'drizzle-orm';
import { check, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  CAUSAS_DE_DEVOLUCION,
  ENTREGAS_VISTAS,
  ESTADOS_DE_AUTORIZACION,
  TIPOS_DE_AUTORIZACION,
} from '../../dominio/embargos/datos-de-autorizacion.js';
import { listaSql } from './alcance-de-descuento.js';

type Columnas = Record<
  | 'empresaId'
  | 'descuentoId'
  | 'tipo'
  | 'resolucionId'
  | 'lineaDeReciboId'
  | 'ordenDestinoId'
  | 'monto'
  | 'enDisputaMedido'
  | 'cambio'
  | 'dejaSinEfectoAId'
  | 'motivo'
  | 'estado'
  | 'creadoEn'
  | 'creadoPor'
  | 'resueltaPor'
  | 'resueltaEn'
  | 'entregaVista'
  | 'receptorVisto'
  | 'cuentaVista'
  | 'beneficiarioVistoId'
  | 'receptorFijadoPorVisto'
  | 'documentoRevisado'
  | 'causa'
  | 'documentoDeRespaldo',
  AnyPgColumn
>;

/** La línea de la que sale el dinero y, al reasignar, la orden que lo recibe. */
const reglasDeLaLinea = (t: Columnas) => [
  check(
    'autorizaciones_linea_solo_al_liberar',
    sql`(${t.tipo} in ('liberar', 'reasignar')) = (${t.lineaDeReciboId} is not null)`,
  ),
  check('autorizaciones_destino_al_reasignar', sql`(${t.tipo} = 'reasignar') = (${t.ordenDestinoId} is not null)`),
];

/** La causa es solo de devolver de más; el documento de respaldo, de eso y de corregir una orden ya aplicada. */
function reglasDeLaDevolucionDeMas(t: Columnas) {
  const conDocumento = sql`coalesce(char_length(trim(${t.documentoDeRespaldo})) between 3 and 150, false)`;
  return [
    check(
      'autorizaciones_causa_al_devolver_de_mas',
      sql`(${t.tipo} = 'devolver_de_mas') = (${t.causa} is not null)
        and (${t.causa} is null or ${t.causa} in (${listaSql(CAUSAS_DE_DEVOLUCION)}))`,
    ),
    check(
      'autorizaciones_documento_de_respaldo',
      sql`case when ${t.tipo} in ('devolver_de_mas', 'corregir_clase') then ${conDocumento}
        when ${t.tipo} = 'corregir_lo_que_pide' then ${t.documentoDeRespaldo} is null or ${conDocumento}
        else ${t.documentoDeRespaldo} is null end`,
    ),
  ];
}

/** Lo que cambia datos lleva el de antes y el que se pide; quitar, a cuál quita. */
function reglasDelCambio(t: Columnas) {
  return [
    check(
      'autorizaciones_cambio_segun_el_tipo',
      sql`case when ${t.tipo} in ('cambiar_entrega', 'corregir_recepcion', 'corregir_alimentos_atrasados',
          'corregir_alcance', 'corregir_lo_que_pide', 'corregir_clase', 'terminar', 'terminar_por_error') then ${t.cambio} is not null
        when ${t.tipo} = 'anular' then true else ${t.cambio} is null end`,
    ),
    check('autorizaciones_quita_una', sql`(${t.tipo} = 'quitar_autorizacion') = (${t.dejaSinEfectoAId} is not null)`),
  ];
}

/** Qué lleva cada tipo. */
function reglasDelTipo(t: Columnas) {
  return [
    check('autorizaciones_tipo_valido', sql`${t.tipo} in (${listaSql(TIPOS_DE_AUTORIZACION)})`),
    check(
      'autorizaciones_con_resolucion',
      sql`(${t.tipo} not in ('liberar', 'reasignar', 'devolver', 'terminar') or ${t.resolucionId} is not null)
        and (${t.tipo} <> 'terminar_por_error' or ${t.resolucionId} is null)
        and (${t.tipo} <> 'devolver_de_mas' or (${t.resolucionId} is not null) = coalesce(${t.causa} = 'tras_el_cese', false))`,
    ),
    ...reglasDeLaLinea(t),
    check(
      'autorizaciones_monto_segun_el_tipo',
      sql`(${t.tipo} in ('liberar', 'reasignar', 'devolver', 'devolver_de_mas')) = (${t.monto} is not null)
        and (${t.monto} is null or ${t.monto} > 0)`,
    ),
    ...reglasDeLaDevolucionDeMas(t),
    check('autorizaciones_disputa_al_liberar', sql`(${t.tipo} = 'liberar') = (${t.enDisputaMedido} is not null)`),
    ...reglasDelCambio(t),
  ];
}

/** Segunda persona: quien resuelve no es quien pidió. */
function reglasDeLaResolucion(t: Columnas) {
  return [
    check('autorizaciones_motivo_largo', sql`char_length(trim(${t.motivo})) between 10 and 300`),
    check('autorizaciones_estado_valido', sql`${t.estado} in (${listaSql(ESTADOS_DE_AUTORIZACION)})`),
    check(
      'autorizaciones_segunda_persona',
      sql`${t.estado} not in ('autorizada', 'rechazada', 'sin_efecto')
        or (${t.resueltaPor} is not null and ${t.resueltaEn} is not null and ${t.resueltaPor} is distinct from ${t.creadoPor})`,
    ),
  ];
}

/** La copia de lo que vio quien autorizó una liberación o un cambio de clase, y la casilla. Un resultado nulo pasaría: va `coalesce`. */
function reglasDeLaCopia(t: Columnas) {
  const liberada = sql`${t.tipo} in ('liberar', 'reasignar') and ${t.estado} in ('autorizada', 'sin_efecto')`;
  const resuelta = sql`${t.estado} in ('autorizada', 'sin_efecto')`;
  return [
    check(
      'autorizaciones_copia_al_liberar',
      sql`case when ${liberada} then ${t.entregaVista} is not null and ${t.receptorVisto} is not null
          and ${t.beneficiarioVistoId} is not null and ${t.receptorFijadoPorVisto} is not null
          and coalesce(${t.entregaVista} in (${listaSql(ENTREGAS_VISTAS)}), false)
          and (${t.cuentaVista} is not null) = coalesce(${t.entregaVista} = 'a_una_cuenta', false)
        when ${t.tipo} = 'corregir_clase' and ${resuelta}
          then coalesce(${t.entregaVista} in (${listaSql(ENTREGAS_VISTAS)}), true)
        else num_nonnulls(${t.entregaVista}, ${t.receptorVisto}, ${t.cuentaVista}, ${t.beneficiarioVistoId},
          ${t.receptorFijadoPorVisto}) = 0 end`,
    ),
    check(
      'autorizaciones_documento_revisado',
      sql`case when ${t.tipo} in ('liberar', 'reasignar', 'terminar_por_error', 'devolver_de_mas', 'corregir_clase')
          then case when ${resuelta} then coalesce(${t.documentoRevisado}, false) else ${t.documentoRevisado} is null end
        when ${t.tipo} in ('cambiar_entrega', 'corregir_lo_que_pide') then coalesce(${t.documentoRevisado}, true)
        else ${t.documentoRevisado} is null end`,
    ),
  ];
}

/** La bandeja, y una sola solicitud pendiente por orden y tipo (en las liberaciones, por línea). */
function indices(t: Columnas) {
  return [
    index('autorizaciones_bandeja_idx').on(t.empresaId, t.estado, t.creadoEn),
    index('autorizaciones_descuento_idx').on(t.descuentoId),
    index('autorizaciones_linea_idx')
      .on(t.lineaDeReciboId)
      .where(sql`${t.lineaDeReciboId} is not null`),
    index('autorizaciones_destino_idx')
      .on(t.ordenDestinoId)
      .where(sql`${t.ordenDestinoId} is not null`),
    index('autorizaciones_resolucion_idx')
      .on(t.resolucionId)
      .where(sql`${t.resolucionId} is not null`),
    uniqueIndex('autorizaciones_pendiente_unica')
      .on(t.descuentoId, t.tipo)
      .where(sql`${t.estado} = 'solicitada' and ${t.tipo} not in ('liberar', 'reasignar')`),
    uniqueIndex('autorizaciones_liberacion_pendiente_unica')
      .on(t.lineaDeReciboId)
      .where(sql`${t.estado} = 'solicitada' and ${t.tipo} in ('liberar', 'reasignar')`),
  ];
}

export const reglasDeAutorizacion = (t: Columnas) => [
  ...reglasDelTipo(t),
  ...reglasDeLaResolucion(t),
  ...reglasDeLaCopia(t),
  ...indices(t),
];
