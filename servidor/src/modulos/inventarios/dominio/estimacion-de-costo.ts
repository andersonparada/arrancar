import { proporcion } from './costeo/escalas.js';

/** Con qué se descontó (o no) el IVA del costo estimado. Se guarda y no se recalcula después. */
export const TRATAMIENTOS_DE_IVA = [
  'con_credito',
  'empresa_sin_credito',
  'proveedor_sin_credito',
  'regimen_desconocido',
] as const;

export type TratamientoDeIva = (typeof TRATAMIENTOS_DE_IVA)[number];

export const ORIGENES_DEL_COSTO = ['escrito', 'orden', 'ultima_compra', 'promedio'] as const;

export type OrigenDelCosto = (typeof ORIGENES_DEL_COSTO)[number];

/** Lo que se sabe de la empresa y del proveedor en la fecha de la entrada. */
export interface SituacionFiscal {
  /** Nulo si la empresa no tiene datos fiscales. */
  regimenDeLaEmpresa: string | null;
  empresaConCredito: boolean;
  /** Nulo si el proveedor no tiene datos fiscales. */
  regimenDelProveedor: string | null;
  /** Centésimas de punto: 1200 es 12 %. */
  tasaDeIva: bigint;
}

export const AVISO_DE_PROVEEDOR_SIN_REGIMEN =
  'No se sabe el régimen del proveedor: el costo se estimó completo, sin descontar IVA. Complete sus datos fiscales.';

export const AVISO_DE_EMPRESA_SIN_REGIMEN =
  'La empresa no tiene datos fiscales: el costo se estimó completo, sin descontar IVA.';

export function tratamientoDeIva(fiscal: SituacionFiscal): TratamientoDeIva {
  if (fiscal.regimenDeLaEmpresa !== null && !fiscal.empresaConCredito) return 'empresa_sin_credito';
  if (fiscal.regimenDeLaEmpresa === null || fiscal.regimenDelProveedor === null) return 'regimen_desconocido';
  return fiscal.regimenDelProveedor === 'general' ? 'con_credito' : 'proveedor_sin_credito';
}

export function avisoDeRegimen(fiscal: SituacionFiscal): string | null {
  if (tratamientoDeIva(fiscal) !== 'regimen_desconocido') return null;
  return fiscal.regimenDeLaEmpresa === null ? AVISO_DE_EMPRESA_SIN_REGIMEN : AVISO_DE_PROVEEDOR_SIN_REGIMEN;
}

/** Un precio escrito: el total de la línea y lo que trae de combustible, en centavos. */
export interface PrecioEscrito {
  monto: bigint;
  precioConIva: boolean;
  idp: bigint;
  /** El combustible exento de IVA no lleva IVA que separar. */
  ivaExento: boolean;
}

export interface CostoEstimado {
  /** Lo que se espera pagar menos el IVA que de verdad se podrá acreditar. */
  costo: bigint;
  /** El IVA que vendrá con la factura y se podrá acreditar; no genera partida. */
  ivaEstimado: bigint;
  tratamiento: TratamientoDeIva;
}

const CIEN_POR_CIENTO = 10_000n;

/** El IVA de lo gravado: incluido en el precio, o por sumarle. El pequeño contribuyente y los demás no cobran IVA aparte. */
function ivaDelPrecio(precio: PrecioEscrito, fiscal: SituacionFiscal): bigint {
  const gravado = precio.monto - precio.idp;
  if (precio.ivaExento || gravado <= 0n) return 0n;
  if (precio.precioConIva) return gravado - proporcion(gravado, CIEN_POR_CIENTO, CIEN_POR_CIENTO + fiscal.tasaDeIva);
  const cobraIva = fiscal.regimenDelProveedor === null || fiscal.regimenDelProveedor === 'general';
  return cobraIva ? proporcion(gravado, fiscal.tasaDeIva, CIEN_POR_CIENTO) : 0n;
}

/** El costo de un precio escrito (`docs/modulos/planes-2026-12-28/ME-LLEGO.md` §3). */
export function costoDelPrecioEscrito(precio: PrecioEscrito, fiscal: SituacionFiscal): CostoEstimado {
  const tratamiento = tratamientoDeIva(fiscal);
  const iva = ivaDelPrecio(precio, fiscal);
  const total = precio.precioConIva ? precio.monto : precio.monto + iva;
  const acreditable = tratamiento === 'con_credito' ? iva : 0n;
  return { costo: total - acreditable, ivaEstimado: acreditable, tratamiento };
}

/** Un costo que sale del kardex ya es neto: solo se calcula el IVA que traería la factura. */
export function costoPropuesto(neto: bigint, fiscal: SituacionFiscal): CostoEstimado {
  const tratamiento = tratamientoDeIva(fiscal);
  const ivaEstimado = tratamiento === 'con_credito' ? proporcion(neto, fiscal.tasaDeIva, CIEN_POR_CIENTO) : 0n;
  return { costo: neto, ivaEstimado, tratamiento };
}
