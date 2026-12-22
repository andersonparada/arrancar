import type { DatosDeConcepto } from './concepto.js';

/** Un concepto de la semilla; los de sistema llevan clave y el usuario no los toca. */
export interface ConceptoInicial {
  claveDeSistema: string | null;
  datos: DatosDeConcepto;
}

type Clasificacion = Pick<DatosDeConcepto, 'aplicaA' | 'actividadDeFlujo' | 'grupoDeFlujo'>;
type Banderas = Partial<
  Pick<DatosDeConcepto, 'esCargoBancario' | 'pideDatosDeIntereses' | 'admiteFactura' | 'noAsignableAProduccion'>
>;

/** Las banderas nacen apagadas (también `admiteFactura`); solo se enciende lo que se indica. */
function concepto(claveDeSistema: string | null, nombre: string, resto: Clasificacion & Banderas): ConceptoInicial {
  const apagadas = {
    esCargoBancario: false,
    pideDatosDeIntereses: false,
    admiteFactura: false,
    noAsignableAProduccion: false,
  };
  return { claveDeSistema, datos: { nombre, ...apagadas, ...resto, activo: true } };
}

const sinFlujo = { actividadDeFlujo: 'ninguna', grupoDeFlujo: null } as const;
const operacion = (grupoDeFlujo: string) => ({ actividadDeFlujo: 'operacion', grupoDeFlujo }) as const;
const inversion = (grupoDeFlujo: string) => ({ actividadDeFlujo: 'inversion', grupoDeFlujo }) as const;
const financiamiento = (grupoDeFlujo: string) => ({ actividadDeFlujo: 'financiamiento', grupoDeFlujo }) as const;

/**
 * Los conceptos que el sistema usa por su cuenta (H3): no se editan, inactivan ni eliminan. `cheque_caduco` ya no
 * existe (P1): el inverso de un cheque caduco hereda el concepto del cheque.
 */
export const CONCEPTOS_DE_SISTEMA: readonly ConceptoInicial[] = [
  concepto('transferencia', 'Transferencia entre cuentas', { aplicaA: 'ambos', ...sinFlujo }),
  concepto('pago_a_proveedor', 'Pago a proveedores', { aplicaA: 'debito', ...operacion('Pagos a proveedores') }),
  concepto('pago_a_proveedor_de_activo', 'Pago a proveedores de activo fijo', {
    aplicaA: 'debito',
    ...inversion('Compra de activos'),
  }),
  concepto('reintegro_de_proveedor', 'Reintegro de proveedores', {
    aplicaA: 'credito',
    ...operacion('Pagos a proveedores'),
  }),
  concepto('reintegro_de_proveedor_de_activo', 'Reintegro de proveedores de activo fijo', {
    aplicaA: 'credito',
    ...inversion('Compra de activos'),
  }),
  concepto('efectivo_para_pagos', 'Efectivo para pagos a proveedores', { aplicaA: 'debito', ...sinFlujo }),
  concepto('devolucion_de_efectivo_para_pagos', 'Devolución de efectivo para pagos', {
    aplicaA: 'credito',
    ...sinFlujo,
  }),
  concepto('faltante_de_efectivo', 'Faltante de efectivo', { aplicaA: 'debito', ...operacion('Faltante de efectivo') }),
  // CCL-B1: Caja chica y Cuentas por liquidar (los dos «de caja chica» ya existían como sugeridos sin clave).
  concepto('fondo_de_caja_chica', 'Fondo de caja chica', { aplicaA: 'debito', ...sinFlujo }),
  concepto('devolucion_de_fondo_de_caja_chica', 'Devolución de fondo de caja chica', {
    aplicaA: 'credito',
    ...sinFlujo,
  }),
  concepto('reintegro_de_caja_chica', 'Reintegro de caja chica', {
    aplicaA: 'debito',
    ...operacion('Reintegros de caja chica'),
  }),
  concepto('reintegro_de_caja_chica_de_activo', 'Reintegro de caja chica de activo fijo', {
    aplicaA: 'debito',
    ...inversion('Compra de activos'),
  }),
  concepto('anticipo_por_liquidar', 'Anticipos por liquidar', { aplicaA: 'debito', ...sinFlujo }),
  concepto('gasto_de_anticipo', 'Gastos liquidados de anticipos', {
    aplicaA: 'debito',
    ...operacion('Gastos liquidados de anticipos'),
  }),
  concepto('gasto_de_anticipo_de_activo', 'Gastos liquidados de anticipos de activo fijo', {
    aplicaA: 'debito',
    ...inversion('Compra de activos'),
  }),
  concepto('anticipo_no_liquidado', 'Anticipos no liquidados', {
    aplicaA: 'debito',
    ...operacion('Anticipos no liquidados'),
  }),
  concepto('devolucion_de_anticipo', 'Devolución de anticipos', { aplicaA: 'credito', ...sinFlujo }),
  // VC-0b: Cuentas por cobrar («Cheque rechazado» ya existía como sugerido sin clave).
  concepto('cobro_a_cliente', 'Cobros a clientes', { aplicaA: 'credito', ...operacion('Cobros a clientes') }),
  concepto('cobro_a_cliente_de_activo', 'Cobro de venta de activo fijo', {
    aplicaA: 'credito',
    ...inversion('Venta de activos'),
  }),
  concepto('devolucion_a_cliente', 'Devoluciones a clientes', {
    aplicaA: 'debito',
    ...operacion('Cobros a clientes'),
  }),
  // CXC-3d: el depósito del efectivo ya cobrado directo; propio, para que no parezca un segundo cobro (§24.8-E).
  concepto('deposito_de_efectivo_cobrado', 'Depósito de efectivo cobrado', {
    aplicaA: 'credito',
    ...operacion('Cobros a clientes'),
  }),
  concepto('cheque_rechazado', 'Cheque rechazado', {
    aplicaA: 'debito',
    ...operacion('Cobros a clientes'),
    esCargoBancario: true,
  }),
  // PL-0b: Planilla. El efectivo de planilla se comporta como el de pagos a proveedores (retiro, depósito y faltante).
  concepto('pago_de_planilla', 'Pago de planilla', { aplicaA: 'debito', ...operacion('Pagos de planilla') }),
  concepto('efectivo_para_planilla', 'Efectivo para planilla', { aplicaA: 'debito', ...sinFlujo }),
  concepto('devolucion_de_efectivo_para_planilla', 'Devolución de efectivo para planilla', {
    aplicaA: 'credito',
    ...sinFlujo,
  }),
  concepto('faltante_de_efectivo_de_planilla', 'Faltante de efectivo de planilla', {
    aplicaA: 'debito',
    ...operacion('Faltante de efectivo'),
  }),
  concepto('pago_de_cuotas_igss', 'Pago de cuotas de IGSS, IRTRA e INTECAP', {
    aplicaA: 'debito',
    ...operacion('Cuotas de IGSS, IRTRA e INTECAP'),
  }),
  concepto('pago_de_isr_retenido', 'Pago de ISR retenido de planilla', {
    aplicaA: 'debito',
    ...operacion('Retenciones de planilla pagadas'),
  }),
  concepto('pago_de_retencion_a_tercero', 'Pago de retenciones a terceros', {
    aplicaA: 'debito',
    ...operacion('Retenciones de planilla pagadas'),
  }),
  concepto('anticipo_de_salario', 'Anticipos de salario', {
    aplicaA: 'debito',
    ...operacion('Anticipos de salario'),
  }),
  // PL-8d: lo que el trabajador devuelve de un anticipo o una deuda (depósito) y lo que se le devuelve de un descuento de más.
  concepto('cobro_a_trabajador', 'Cobros de anticipos y préstamos al personal', {
    aplicaA: 'credito',
    ...operacion('Cobros de anticipos y préstamos al personal'),
  }),
  concepto('reintegro_a_trabajador', 'Reintegros de descuentos al personal', {
    aplicaA: 'debito',
    ...operacion('Reintegros de descuentos al personal'),
  }),
  // TC-1: tarjetas de crédito (las tarjetas no entran al flujo de efectivo; su pago sí, con la política que elija la empresa).
  concepto('pago_de_tarjeta_de_credito', 'Pago de tarjetas de crédito', {
    aplicaA: 'ambos',
    ...operacion('Pagos de tarjetas de crédito'),
  }),
  concepto('adelanto_de_tarjeta_de_credito', 'Adelantos de efectivo de tarjetas', {
    aplicaA: 'ambos',
    ...financiamiento('Adelantos de tarjetas de crédito'),
  }),
  concepto('consumo_por_documentar', 'Consumos de tarjeta por documentar', { aplicaA: 'debito', ...sinFlujo }),
  concepto('saldo_inicial', 'Saldo inicial', { aplicaA: 'ambos', ...sinFlujo }),
  concepto('anulacion_de_apertura', 'Partidas de apertura anuladas', { aplicaA: 'ambos', ...sinFlujo }),
  concepto('sin_clasificar', 'Sin clasificar', { aplicaA: 'ambos', ...sinFlujo }),
];

/** La lista sugerida: un punto de partida que cada empresa edita, inactiva o amplía. */
export const CONCEPTOS_SUGERIDOS: readonly ConceptoInicial[] = [
  concepto(null, 'Depósito de ventas', { aplicaA: 'credito', ...operacion('Cobros a clientes') }),
  concepto(null, 'Comisiones bancarias', {
    aplicaA: 'debito',
    ...operacion('Comisiones bancarias'),
    esCargoBancario: true,
    noAsignableAProduccion: true,
  }),
  concepto(null, 'Intereses ganados', {
    aplicaA: 'credito',
    ...operacion('Intereses ganados'),
    esCargoBancario: true,
    pideDatosDeIntereses: true,
  }),
  concepto(null, 'Préstamo recibido', { aplicaA: 'credito', ...financiamiento('Préstamos recibidos') }),
  concepto(null, 'Pago de préstamo', { aplicaA: 'debito', ...financiamiento('Pagos de préstamos') }),
  concepto(null, 'Compra de activo', { aplicaA: 'debito', ...inversion('Compra de activos') }),
  concepto(null, 'Aporte de socios', { aplicaA: 'credito', ...financiamiento('Aportes de socios') }),
  concepto(null, 'Retiro de socios', { aplicaA: 'debito', ...financiamiento('Retiros de socios') }),
  concepto(null, 'Impuestos', { aplicaA: 'debito', ...operacion('Pago de impuestos') }),
  // Agregados con P5 y P8 (las empresas ya sembradas los reciben con la migración 0022).
  concepto(null, 'Anticipo a proveedores', { aplicaA: 'debito', ...operacion('Anticipos a proveedores') }),
  concepto(null, 'Dividendos pagados', { aplicaA: 'debito', ...financiamiento('Dividendos pagados') }),
  concepto(null, 'Venta de activo', { aplicaA: 'credito', ...inversion('Venta de activos') }),
  concepto(null, 'Préstamo a empresa relacionada', {
    aplicaA: 'debito',
    ...inversion('Préstamos a empresas relacionadas'),
  }),
  concepto(null, 'Préstamo de empresa relacionada', {
    aplicaA: 'credito',
    ...financiamiento('Préstamos de empresas relacionadas'),
  }),
];

export const CONCEPTOS_INICIALES: readonly ConceptoInicial[] = [...CONCEPTOS_DE_SISTEMA, ...CONCEPTOS_SUGERIDOS];
