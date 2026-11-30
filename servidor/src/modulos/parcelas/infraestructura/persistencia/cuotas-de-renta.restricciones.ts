import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, type AnyPgColumn, type ExtraConfigColumn } from 'drizzle-orm/pg-core';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { contratos } from './contratos.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'contratoId'
  | 'numero'
  | 'periodoDesde'
  | 'periodoHasta'
  | 'monto'
  | 'moneda'
  | 'cantidad'
  | 'estado'
  | 'referencia'
  | 'marcadaEn'
  | 'marcadaPor'
  | 'motivoDeOmision',
  AnyPgColumn
> & { vencimiento: ExtraConfigColumn };

/** La llave con el contrato (las cuotas se van con él), el número único y los índices de las listas. */
export function llavesEIndicesDeCuota(t: Columnas) {
  return [
    foreignKey({
      name: 'cuotas_de_renta_contrato_fk',
      columns: [t.contratoId, t.empresaId],
      foreignColumns: [contratos.id, contratos.empresaId],
    }).onDelete('cascade'),
    unique('cuotas_de_renta_numero_unico').on(t.contratoId, t.numero),
    index('cuotas_de_renta_estado_idx').on(t.empresaId, t.estado, t.vencimiento),
    index('cuotas_de_renta_contrato_idx').on(t.contratoId, t.vencimiento),
  ];
}

/** Las reglas de forma; el dominio las repite para dar mensajes claros. */
export function reglasDeCuota(t: Columnas) {
  return [
    check('cuotas_de_renta_numero_positivo', sql`${t.numero} > 0`),
    check('cuotas_de_renta_periodo_ordenado', sql`${t.periodoHasta} >= ${t.periodoDesde}`),
    check('cuotas_de_renta_estado_valido', sql`${t.estado} in ('pendiente', 'documentada', 'omitida')`),
    check('cuotas_de_renta_monto_valido', sql`${t.monto} is null or ${t.monto} > 0`),
    check('cuotas_de_renta_cantidad_valida', sql`${t.cantidad} is null or ${t.cantidad} > 0`),
    check('cuotas_de_renta_una_sola_medida', sql`${t.monto} is null or ${t.cantidad} is null`),
    check('cuotas_de_renta_referencia_valida', textoRecortado(t.referencia, 150)),
    check('cuotas_de_renta_referencia_documentada', sql`${t.referencia} is null or ${t.estado} = 'documentada'`),
    check(
      'cuotas_de_renta_marca_completa',
      sql`(${t.estado} <> 'pendiente') = (${t.marcadaEn} is not null) and (${t.marcadaEn} is not null) = (${t.marcadaPor} is not null)`,
    ),
    check('cuotas_de_renta_motivo_de_omision', sql`(${t.estado} = 'omitida') = (${t.motivoDeOmision} is not null)`),
    check('cuotas_de_renta_motivo_valido', textoRecortado(t.motivoDeOmision, 300)),
  ];
}
