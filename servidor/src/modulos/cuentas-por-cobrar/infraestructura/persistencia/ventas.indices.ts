import { sql } from 'drizzle-orm';
import { index, unique, uniqueIndex } from 'drizzle-orm/pg-core';
import type { ColumnasDeVenta as T } from './ventas.restricciones.js';

export const unicos = (t: T) => [
  unique('ventas_id_empresa_unico').on(t.id, t.empresaId),
  unique('ventas_id_caja_empresa_unico').on(t.id, t.cajaId, t.empresaId),
  unique('ventas_id_empresa_cliente_unico').on(t.id, t.empresaId, t.clienteId),
  unique('ventas_idempotencia_unica').on(t.empresaId, t.cajaId, t.vendidaPor, t.claveDeIdempotencia),
  uniqueIndex('ventas_numero_con_numeracion_unico')
    .on(t.empresaId, t.numeracionId, t.anioDeNumero, t.numero)
    .where(sql`${t.numeracionId} is not null`),
  uniqueIndex('ventas_referencia_interna_unica')
    .on(t.empresaId, t.anioDeNumero, t.numero)
    .where(sql`${t.numeracionId} is null`),
  unique('ventas_certificacion_unica').on(t.certificacionId),
];

export const indices = (t: T) => [
  index('ventas_fecha_clase_idx').on(t.empresaId, t.fecha, t.clase),
  index('ventas_fecha_de_entrega_idx').on(t.empresaId, t.fechaDeEntrega, t.clase),
  index('ventas_turno_idx').on(t.turnoId),
  index('ventas_cliente_idx').on(t.empresaId, t.clienteId, t.fecha),
  // Para ofrecer las de mostrador al ligar una factura, las más recientes primero (VCJ-9).
  index('ventas_sin_cliente_por_ligar_idx')
    .on(t.empresaId, t.fechaDeEntrega, t.numero)
    .where(sql`${t.clase} = 'control' and ${t.estado} = 'vigente' and ${t.clienteId} is null`),
  index('ventas_por_certificar_idx')
    .on(t.empresaId, t.estadoFiscal)
    .where(sql`${t.estadoFiscal} in ('por_certificar', 'en_contingencia', 'rechazado')`),
  index('ventas_entrega_pendiente_idx')
    .on(t.empresaId, t.entrega)
    .where(sql`${t.entrega} = 'pendiente'`),
  index('ventas_motivo_de_control_idx')
    .on(t.empresaId, t.motivoDeControl, t.fecha)
    .where(sql`${t.clase} = 'control'`),
  index('ventas_numeracion_idx').on(t.numeracionId),
  index('ventas_numero_impreso_idx')
    .on(t.empresaId, t.numeroImpreso)
    .where(sql`${t.numeroImpreso} is not null`),
  ...indicesDeLlaves(t),
];

const indicesDeLlaves = (t: T) => [
  index('ventas_forma_idx').on(t.formaId),
  index('ventas_importacion_idx')
    .on(t.importacionId)
    .where(sql`${t.importacionId} is not null`),
  index('ventas_autorizacion_de_anulacion_idx')
    .on(t.autorizacionDeAnulacionId)
    .where(sql`${t.autorizacionDeAnulacionId} is not null`),
  index('ventas_documento_de_inventario_idx')
    .on(t.documentoDeInventarioId)
    .where(sql`${t.documentoDeInventarioId} is not null`),
  index('ventas_vendida_por_idx').on(t.vendidaPor),
];
