import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'tipo'
  | 'estado'
  | 'monto'
  | 'montoEnQuetzales'
  | 'acumuladoAlSolicitar'
  | 'aprobacionesRequeridas'
  | 'cuentaBancariaId'
  | 'cuentaDestinoId'
  | 'chequeraId'
  | 'beneficiario'
  | 'conceptoId'
  | 'noNegociable'
  | 'paraAbonoEnCuenta'
  | 'resueltaPor'
  | 'resueltaEn'
  | 'motivo'
  | 'movimientoId'
  | 'transferenciaId'
  | 'ejecutadaEn'
  | 'ejecutadaPor',
  AnyPgColumn
>;

/** Cada dato de la solicitud existe solo en los tipos que lo usan (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §3.3). */
const restriccionesPorTipo = (t: Columnas) => [
  check('solicitudes_tipo_valido', sql`${t.tipo} in ('cheque', 'nota_de_debito', 'transferencia')`),
  check(
    'solicitudes_destino_segun_tipo',
    sql`(${t.tipo} = 'transferencia') = (${t.cuentaDestinoId} is not null)
        and (${t.cuentaDestinoId} is null or ${t.cuentaDestinoId} <> ${t.cuentaBancariaId})`,
  ),
  check('solicitudes_chequera_segun_tipo', sql`(${t.tipo} = 'cheque') = (${t.chequeraId} is not null)`),
  check(
    'solicitudes_beneficiario_segun_tipo',
    sql`case when ${t.tipo} = 'transferencia' then ${t.beneficiario} is null
        else coalesce(${t.beneficiario} = btrim(${t.beneficiario}) and char_length(${t.beneficiario}) between 1 and 150, false) end`,
  ),
  check('solicitudes_concepto_segun_tipo', sql`${t.tipo} = 'transferencia' or ${t.conceptoId} is not null`),
  check('solicitudes_no_negociable_solo_cheque', sql`not ${t.noNegociable} or ${t.tipo} = 'cheque'`),
  check('solicitudes_abono_en_cuenta_solo_cheque', sql`not ${t.paraAbonoEnCuenta} or ${t.tipo} = 'cheque'`),
];

/** Los montos, los aprobadores requeridos y que el estado sea conocido. */
const restriccionesDeMontos = (t: Columnas) => [
  check('solicitudes_monto_positivo', sql`${t.monto} > 0`),
  check('solicitudes_monto_en_quetzales_positivo', sql`${t.montoEnQuetzales} > 0`),
  check('solicitudes_acumulado_incluye_el_monto', sql`${t.acumuladoAlSolicitar} >= ${t.montoEnQuetzales}`),
  check('solicitudes_aprobaciones_requeridas_validas', sql`${t.aprobacionesRequeridas} between 1 and 2`),
  check('solicitudes_estado_valido', sql`${t.estado} in ('solicitada', 'aprobada', 'rechazada', 'cancelada')`),
];

/** Lo que acompaña al estado: quién resolvió, el motivo, el resultado y la referencia del banco. */
const restriccionesPorEstado = (t: Columnas) => [
  check(
    'solicitudes_resolucion_de_su_estado',
    sql`(${t.estado} = 'solicitada') = (${t.resueltaPor} is null and ${t.resueltaEn} is null)
        and (${t.resueltaPor} is null) = (${t.resueltaEn} is null)`,
  ),
  check(
    'solicitudes_motivo_de_su_estado',
    sql`case when ${t.estado} in ('rechazada', 'cancelada')
        then ${t.motivo} is not null and char_length(btrim(${t.motivo})) between 1 and 300
        else ${t.motivo} is null end`,
  ),
  check(
    'solicitudes_resultado_de_su_estado',
    sql`(${t.estado} = 'aprobada') = (${t.movimientoId} is not null or ${t.transferenciaId} is not null)
        and (${t.movimientoId} is null or ${t.tipo} <> 'transferencia')
        and (${t.transferenciaId} is null or ${t.tipo} = 'transferencia')`,
  ),
  check(
    'solicitudes_ejecutada_solo_aprobada',
    sql`(${t.ejecutadaEn} is null and ${t.ejecutadaPor} is null)
        or (${t.ejecutadaEn} is not null and ${t.ejecutadaPor} is not null
            and ${t.estado} = 'aprobada' and ${t.tipo} <> 'cheque')`,
  ),
];

/** Todos los checks de `bancos.solicitudes`. */
export const restriccionesDeSolicitudes = (t: Columnas) => [
  ...restriccionesPorTipo(t),
  ...restriccionesDeMontos(t),
  ...restriccionesPorEstado(t),
];
