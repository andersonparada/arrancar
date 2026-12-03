import type { ClaseDeDocumentoDeVenta } from '../../../core/contratos/libro-de-ventas.contratos.js';

/** Con qué se liquida un documento que **carga** (factura, nota de débito y factura especial recibida): `docs/modulos/diseno-ventas-y-caja.md` §24.10-L2. */
export const CLASES_DE_CARGO = [
  'contado_caja',
  'valores_por_depositar',
  'contado_banco',
  'tarjeta_por_liquidar',
  'por_cobrar_sin_cartera',
  'compensacion',
  'en_especie',
  'sin_contraprestacion',
] as const;

/** Con qué se liquida un documento que **abona** (nota de crédito y de abono). */
export const CLASES_DE_ABONO = [
  'devuelto_caja',
  'devuelto_valores_por_depositar',
  'devuelto_banco',
  'reverso_tarjeta_por_liquidar',
  'rebaja_por_cobrar_sin_cartera',
  'saldo_a_favor_sin_cartera',
] as const;

export const CLASES_DE_LIQUIDACION = [...CLASES_DE_CARGO, ...CLASES_DE_ABONO] as const;
export type ClaseDeLiquidacion = (typeof CLASES_DE_LIQUIDACION)[number];

/** Las liquidaciones sin dinero: exigen un permiso propio. */
export const CLASES_SIN_DINERO: readonly ClaseDeLiquidacion[] = ['compensacion', 'en_especie', 'sin_contraprestacion'];

/** Las clases de caja: solo existen con turno abierto (L4); sin turno, el efectivo y los cheques van a valores por depositar. */
export const CLASES_DE_CAJA: readonly ClaseDeLiquidacion[] = ['contado_caja', 'devuelto_caja'];

/** Las únicas clases que llevan cuenta bancaria. */
export const CLASES_CON_CUENTA: readonly ClaseDeLiquidacion[] = ['contado_banco', 'devuelto_banco'];

/** Las clases que exigen el texto libre `motivo`. */
export const CLASES_CON_MOTIVO: readonly ClaseDeLiquidacion[] = ['compensacion', 'en_especie'];

/** Lista cerrada de motivos de «sin contraprestación» (V-L4, I-5 e I-13 = a). */
export const MOTIVOS_SIN_CONTRAPRESTACION = [
  'retiro_de_propietario',
  'autoconsumo',
  'muestras_y_promocion',
  'donacion',
  'faltante_de_inventario',
] as const;
export type MotivoSinContraprestacion = (typeof MOTIVOS_SIN_CONTRAPRESTACION)[number];

/** Cuándo se escribe la fila: al registrar el documento o al anularlo (L6). */
export const MOMENTOS_DE_LIQUIDACION = ['registro', 'anulacion'] as const;
export type MomentoDeLiquidacion = (typeof MOMENTOS_DE_LIQUIDACION)[number];

/**
 * La clase de cargo contraria a una de abono: lo que se escribe al anular una nota. El saldo a favor no tiene una:
 * se anula con la misma clase y `momento = 'anulacion'` (como lo sin dinero), para que Contabilidad cancele ese pasivo.
 */
const CLASE_DE_CARGO_EQUIVALENTE: Partial<Record<ClaseDeLiquidacion, ClaseDeLiquidacion>> = {
  devuelto_caja: 'contado_caja',
  devuelto_valores_por_depositar: 'valores_por_depositar',
  devuelto_banco: 'contado_banco',
  reverso_tarjeta_por_liquidar: 'tarjeta_por_liquidar',
  rebaja_por_cobrar_sin_cartera: 'por_cobrar_sin_cartera',
};

/** La clase con que se devuelve lo que entró con cada clase de contado (A3 y V-L2: la fija el dominio, no el usuario). */
const CLASE_DE_DEVOLUCION: Partial<Record<ClaseDeLiquidacion, ClaseDeLiquidacion>> = {
  contado_caja: 'devuelto_caja',
  valores_por_depositar: 'devuelto_valores_por_depositar',
  contado_banco: 'devuelto_banco',
  tarjeta_por_liquidar: 'reverso_tarjeta_por_liquidar',
};

/** Las clases que un documento admite según lo que hace con la deuda; el recibo no se liquida (`null`). */
export function clasesQueAdmite(
  clase: ClaseDeDocumentoDeVenta,
  esRecibo: boolean,
): readonly ClaseDeLiquidacion[] | null {
  if (esRecibo) return null;
  return clase === 'cargo' ? CLASES_DE_CARGO : CLASES_DE_ABONO;
}

/** La clase con que se devuelve lo que entró con una clase de contado; `null` si la clase no es de contado. */
export const claseDeDevolucion = (clase: ClaseDeLiquidacion): ClaseDeLiquidacion | null =>
  CLASE_DE_DEVOLUCION[clase] ?? null;

/** La clase de cargo equivalente a una de abono (la que se escribe al anular una nota). */
export const claseDeCargoEquivalente = (clase: ClaseDeLiquidacion): ClaseDeLiquidacion =>
  CLASE_DE_CARGO_EQUIVALENTE[clase] ?? clase;

export const esClaseSinDinero = (clase: ClaseDeLiquidacion): boolean => CLASES_SIN_DINERO.includes(clase);
export const esClaseDeCaja = (clase: ClaseDeLiquidacion): boolean => CLASES_DE_CAJA.includes(clase);
export const llevaCuentaBancaria = (clase: ClaseDeLiquidacion): boolean => CLASES_CON_CUENTA.includes(clase);
export const esClaseDeContado = (clase: ClaseDeLiquidacion): boolean => claseDeDevolucion(clase) !== null;
