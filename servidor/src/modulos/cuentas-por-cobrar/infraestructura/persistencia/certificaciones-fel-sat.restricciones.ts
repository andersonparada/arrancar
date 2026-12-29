import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import type { ColumnasDeCertificacion } from './certificaciones-fel.restricciones.js';
import { largoOpcional, lista } from './compartido.js';

export const ESTADOS_EN_LA_SAT = ['vigente', 'anulado', 'rechazado'] as const;
export type EstadoEnLaSat = (typeof ESTADOS_EN_LA_SAT)[number];
type T = ColumnasDeCertificacion;

/** La anulación ante la SAT se anota en la misma fila: nunca se borra el DTE (contador F6). */
export const restriccionesDeAnulacionSat = (t: T) => [
  check('certificaciones_fel_estado_sat_valido', sql`${t.estadoSat} in (${lista(ESTADOS_EN_LA_SAT)})`),
  check(
    'certificaciones_fel_anulacion_completa',
    sql`(${t.estadoSat} = 'anulado') = (num_nonnulls(${t.anuladoEnLaSatEn}, ${t.motivoDeAnulacionSat}, ${t.medioDeAnulacion}, ${t.anulacionRegistradaPor}, ${t.anulacionRegistradaEn}) = 5)`,
  ),
  check(
    'certificaciones_fel_constancia_con_anulacion',
    sql`${t.anulacionArchivoId} is null or ${t.estadoSat} = 'anulado'`,
  ),
  check(
    'certificaciones_fel_medio_de_anulacion_valido',
    sql`${t.medioDeAnulacion} is null or ${t.medioDeAnulacion} in ('certificador', 'transcripcion')`,
  ),
  largoOpcional('certificaciones_fel_motivo_de_anulacion_largo', t.motivoDeAnulacionSat, 255),
];

/** Solo se descarta una transcripción de una venta formal que la SAT no tiene anulada (VCJ-9). */
export const restriccionesDeDescarte = (t: T) => [
  check(
    'certificaciones_fel_descartada_solo_transcrita',
    sql`${t.descartadaEn} is null or (${t.medio} = 'transcripcion' and ${t.origen} in ('venta_formal', 'devolucion') and ${t.estadoSat} = 'vigente')`,
  ),
];
