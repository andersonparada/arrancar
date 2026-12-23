import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import {
  CAUSAS_DE_MERMA,
  CAUSAS_DE_SALIDA_ESPECIAL,
  DESTINOS_DE_LA_MERCADERIA,
} from '../../dominio/descarga-de-venta.js';
import { largo, largoOpcional, lista, restriccionesDeAnulacion, type Cols } from './compartido.js';

export const CLASES_DE_VENTA = ['formal', 'control'] as const;
export const CONDICIONES_DE_VENTA = ['contado', 'credito', 'mixto'] as const;
export const ENTREGAS = ['entregada', 'pendiente'] as const;
export const MOTIVOS_DE_CONTROL = [
  'pedido_sin_entrega',
  'fel_externa',
  'consolidar_al_cierre',
  'contingencia',
  'pendiente_de_fel',
  'otro',
] as const;
export const ESTADOS_FISCALES = [
  'no_aplica',
  'por_certificar',
  'en_contingencia',
  'certificado',
  'aceptado',
  'transcrito',
  'importado',
  'rechazado',
] as const;
export type ClaseDeVenta = (typeof CLASES_DE_VENTA)[number];
export type CondicionDeVenta = (typeof CONDICIONES_DE_VENTA)[number];
export type EntregaDeVenta = (typeof ENTREGAS)[number];
export type MotivoDeControl = (typeof MOTIVOS_DE_CONTROL)[number];
export type EstadoFiscal = (typeof ESTADOS_FISCALES)[number];

/** Las columnas de `ventas` que usan sus restricciones (la tabla las pasa desde su callback). */
export type ColumnasDeVenta = Cols<
  | 'id'
  | 'empresaId'
  | 'cajaId'
  | 'turnoId'
  | 'claseDeCaja'
  | 'formaId'
  | 'clase'
  | 'numeracionId'
  | 'numero'
  | 'anioDeNumero'
  | 'numeroImpreso'
  | 'vendidaEn'
  | 'fecha'
  | 'entrega'
  | 'fechaDeEntrega'
  | 'entregadaEn'
  | 'cuentaId'
  | 'clienteId'
  | 'cargoId'
  | 'nombreDelCliente'
  | 'nitReceptor'
  | 'condicion'
  | 'subtotal'
  | 'descuento'
  | 'total'
  | 'moneda'
  | 'tipoDeCambio'
  | 'inscritaAlVender'
  | 'motivoDeControl'
  | 'motivoDeControlTexto'
  | 'fotoFiscal'
  | 'estadoFiscal'
  | 'certificacionId'
  | 'importacionId'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'fechaDeAnulacion'
  | 'destinoDeLaMercaderia'
  | 'causaDelDestino'
  | 'claveDeIdempotencia'
  | 'hashDelContenido'
  | 'vendidaPor'
  | 'creadoEn'
  | 'origenDeCertificacion'
  | 'medioDeCertificacion'
  | 'documentoDeInventarioId'
  | 'autorizacionDeAnulacionId'
  | 'regimenIva'
  | 'regimenIsr'
>;
type T = ColumnasDeVenta;

/** Caja, turno, clase y entrega: sin turno solo en la caja directa, y la entrega con su fecha real. */
export const restriccionesDeCaja = (t: T) => [
  check('ventas_clase_valida', sql`${t.clase} in (${lista(CLASES_DE_VENTA)})`),
  check('ventas_clase_de_caja_valida', sql`${t.claseDeCaja} in ('con_turno', 'directa')`),
  check('ventas_turno_segun_la_caja', sql`(${t.claseDeCaja} = 'con_turno') = (${t.turnoId} is not null)`),
  check('ventas_entrega_valida', sql`${t.entrega} in (${lista(ENTREGAS)})`),
  check('ventas_entregada_con_fecha', sql`(${t.entrega} = 'entregada') = (${t.entregadaEn} is not null)`),
  check(
    'ventas_fecha_de_entrega_de_lo_entregado',
    sql`(${t.entrega} = 'entregada') = (${t.fechaDeEntrega} is not null)`,
  ),
  check('ventas_fecha_de_entrega_no_antes', sql`${t.fechaDeEntrega} is null or ${t.fechaDeEntrega} >= ${t.fecha}`),
  check('ventas_condicion_valida', sql`${t.condicion} in (${lista(CONDICIONES_DE_VENTA)})`),
  check('ventas_credito_con_cliente', sql`${t.condicion} = 'contado' or ${t.clienteId} is not null`),
];

/** Los importes: el total es el subtotal menos el descuento, y solo quetzales por ahora (`solo_quetzales_por_ahora`). */
export const restriccionesDeImportes = (t: T) => [
  check('ventas_total_cuadra', sql`${t.total} = ${t.subtotal} - ${t.descuento}`),
  check('ventas_total_positivo', sql`${t.total} > 0`),
  check('ventas_descuento_no_negativo', sql`${t.descuento} >= 0`),
  check('ventas_solo_quetzales', sql`${t.moneda} = 'GTQ' and ${t.tipoDeCambio} = 1`),
  check('ventas_numero_positivo', sql`${t.numero} > 0 and ${t.anioDeNumero} >= 0`),
];

/** Cliente y régimen copiados, y la foto fiscal acotada (§3.6). */
export const restriccionesDeCliente = (t: T) => [
  check('ventas_cargo_con_cliente', sql`${t.cargoId} is null or ${t.clienteId} is not null`),
  largo('ventas_nombre_del_cliente_largo', t.nombreDelCliente, 200),
  check('ventas_nit_solo_en_formal', sql`${t.clase} = 'formal' or ${t.nitReceptor} is null`),
  largoOpcional('ventas_nit_receptor_largo', t.nitReceptor, 20),
  largoOpcional('ventas_regimen_iva_largo', t.regimenIva, 40),
  largoOpcional('ventas_regimen_isr_largo', t.regimenIsr, 40),
  check(
    'ventas_foto_fiscal_acotada',
    sql`jsonb_typeof(${t.fotoFiscal}) = 'object' and octet_length(${t.fotoFiscal}::text) <= 8192`,
  ),
];

/** El motivo de una venta de control, que en empresa inscrita es una declaración obligatoria (§3.8, VJ-P1). */
export const restriccionesDeMotivo = (t: T) => [
  check(
    'ventas_motivo_valido',
    sql`${t.motivoDeControl} is null or ${t.motivoDeControl} in (${lista(MOTIVOS_DE_CONTROL)})`,
  ),
  check('ventas_motivo_solo_en_control', sql`${t.clase} = 'control' or ${t.motivoDeControl} is null`),
  check(
    'ventas_motivo_en_empresa_inscrita',
    sql`not (${t.clase} = 'control' and ${t.inscritaAlVender} and ${t.motivoDeControl} is null)`,
  ),
  check(
    'ventas_pedido_sin_entrega_pendiente',
    sql`${t.motivoDeControl} is distinct from 'pedido_sin_entrega' or ${t.entrega} = 'pendiente'`,
  ),
  check(
    'ventas_motivo_otro_con_texto',
    sql`${t.motivoDeControl} is distinct from 'otro' or ${t.motivoDeControlTexto} is not null`,
  ),
  largoOpcional('ventas_motivo_texto_largo', t.motivoDeControlTexto, 200),
];

/** Numeración de control y número impreso atado al número (§25.3, seguridad H12). */
export const restriccionesDeNumeracion = (t: T) => [
  check('ventas_numeracion_segun_clase', sql`(${t.clase} = 'control') = (${t.numeracionId} is not null)`),
  check('ventas_numero_impreso_con_numeracion', sql`(${t.numeracionId} is null) = (${t.numeroImpreso} is null)`),
  check(
    'ventas_numero_impreso_formato',
    sql`${t.numeroImpreso} is null or ${t.numeroImpreso} ~ '^[A-Z0-9]{2,6}-([0-9]{4}-)?[0-9]{6,}$'`,
  ),
  check(
    'ventas_numero_impreso_es_el_numero',
    sql`${t.numeroImpreso} is null or ${t.numeroImpreso} ~ ('-0*' || ${t.numero}::text || '$')`,
  ),
  check(
    'ventas_numero_impreso_con_el_anio',
    sql`${t.numeroImpreso} is null or ${t.anioDeNumero} = 0 or ${t.numeroImpreso} like '%-' || ${t.anioDeNumero} || '-%'`,
  ),
];

/** El estado fiscal y su certificación: una formal certificada tiene la suya y una pendiente no (§25.17.5). */
export const restriccionesDeEstadoFiscal = (t: T) => [
  check('ventas_estado_fiscal_valido', sql`${t.estadoFiscal} in (${lista(ESTADOS_FISCALES)})`),
  check('ventas_estado_fiscal_segun_clase', sql`(${t.clase} = 'control') = (${t.estadoFiscal} = 'no_aplica')`),
  check(
    'ventas_formal_con_certificacion',
    sql`${t.clase} <> 'formal' or (${t.estadoFiscal} in ('certificado', 'aceptado', 'transcrito', 'importado')) = (${t.certificacionId} is not null)`,
  ),
  check(
    'ventas_control_con_dte_externo',
    sql`${t.clase} <> 'control' or (${t.motivoDeControl} is not distinct from 'fel_externa') = (${t.certificacionId} is not null)`,
  ),
  check('ventas_importada_con_lote', sql`(${t.estadoFiscal} = 'importado') = (${t.importacionId} is not null)`),
];

/** Qué pasó con la mercadería al anular (VCJ-4j): solo en una anulada, y la causa concreta según el destino. */
const restriccionesDelDestino = (t: T) => [
  check(
    'ventas_destino_de_la_mercaderia_valido',
    sql`${t.destinoDeLaMercaderia} is null or ${t.destinoDeLaMercaderia} in (${lista(DESTINOS_DE_LA_MERCADERIA)})`,
  ),
  check('ventas_destino_solo_en_anulada', sql`${t.destinoDeLaMercaderia} is null or ${t.estado} = 'anulada'`),
  check(
    'ventas_causa_segun_el_destino',
    sql`coalesce(${t.destinoDeLaMercaderia} in ('merma', 'salida_especial'), false) = (${t.causaDelDestino} is not null)`,
  ),
  check(
    'ventas_causa_valida_para_el_destino',
    sql`${t.causaDelDestino} is null or (${t.destinoDeLaMercaderia} = 'merma' and ${t.causaDelDestino} in (${lista(CAUSAS_DE_MERMA)})) or (${t.destinoDeLaMercaderia} = 'salida_especial' and ${t.causaDelDestino} in (${lista(CAUSAS_DE_SALIDA_ESPECIAL)}))`,
  ),
];

/** La anulación completa y su fecha: el número y el DTE de una venta anulada se conservan (§25.7). */
export const restriccionesDeAnulacionDeVenta = (t: T) => [
  check('ventas_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('ventas_fecha_de_anulacion_coherente', sql`(${t.estado} = 'anulada') = (${t.fechaDeAnulacion} is not null)`),
  ...restriccionesDeAnulacion('ventas', t),
  ...restriccionesDelDestino(t),
];
