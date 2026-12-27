import type { DocumentoPorCobrar } from './documento-por-cobrar.js';

/**
 * Tres preguntas distintas sobre un cargo, todas por su tipo (CXC-6d A). Confundirlas daría por facturado lo que no
 * tiene factura. Cada una tiene su gemela SQL en `clase-del-documento.sql.ts`, armada de la misma lista.
 */
/** Lo que se le devolvió al cliente de un cheque que después rebotó (CXC-5d): no es una venta. */
export const TIPOS_DE_DEVOLUCION: readonly string[] = ['devolucion_por_cobrar', 'devolucion_por_cobrar_de_control'];
/** La rebaja de una venta sin factura por devolver mercadería (VCJ-14): un abono interno. */
export const TIPO_DE_REBAJA_INTERNA = 'rebaja_interna';
export const TIPOS_DE_CONTROL: readonly string[] = [
  TIPO_DE_REBAJA_INTERNA,
  'comprobante_interno',
  'otro_cargo',
  'devolucion_por_cobrar_de_control',
];
export const TIPOS_SIN_FACTURA: readonly string[] = [
  'comprobante_interno',
  'otro_cargo',
  TIPO_DE_REBAJA_INTERNA,
  ...TIPOS_DE_DEVOLUCION,
];
export const TIPOS_SIN_NOTAS: readonly string[] = ['otro_cargo', TIPO_DE_REBAJA_INTERNA, ...TIPOS_DE_DEVOLUCION];

type ConTipo = Pick<DocumentoPorCobrar, 'tipo'>;

/** ¿Con qué recibo se cobra? Verdadero: recibo de pago; falso: recibo de cobro. */
export const esDeControl = ({ tipo }: ConTipo): boolean => TIPOS_DE_CONTROL.includes(tipo);

/** ¿Hay una factura detrás? Lo que diga «facturado» o «con factura» pregunta esto, no la clase. */
export const tieneFactura = ({ tipo }: ConTipo): boolean => !TIPOS_SIN_FACTURA.includes(tipo);

/** ¿Lo puede rebajar una nota de crédito o de abono? Una venta de control, además, solo por la regla de clases. */
export const admiteNotas = ({ tipo }: ConTipo): boolean => !TIPOS_SIN_NOTAS.includes(tipo);

export const esDevolucionPorCobrar = ({ tipo }: ConTipo): boolean => TIPOS_DE_DEVOLUCION.includes(tipo);
