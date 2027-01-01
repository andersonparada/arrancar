/**
 * El IVA y el costo de un precio de compra que todavía no tiene factura (lo que llega sin ella y lo que se pide a un
 * proveedor): cuánto se espera pagar y cuánto de eso se podrá acreditar.
 */

/** Con qué se descontó (o no) el IVA del costo estimado. Se guarda y no se recalcula después. */
export const TRATAMIENTOS_DE_IVA = [
  'con_credito',
  'empresa_sin_credito',
  'proveedor_sin_credito',
  'regimen_desconocido',
] as const;

export type TratamientoDeIva = (typeof TRATAMIENTOS_DE_IVA)[number];

/** Lo que se sabe de la empresa y del proveedor en la fecha de la compra. */
export interface SituacionFiscal {
  /** Nulo si la empresa no tiene datos fiscales. */
  regimenDeLaEmpresa: string | null;
  empresaConCredito: boolean;
  /** Nulo si el proveedor no tiene datos fiscales. */
  regimenDelProveedor: string | null;
  /** Centésimas de punto: 1200 es 12 %. */
  tasaDeIva: bigint;
}

/** Un precio escrito: el total de la línea y lo que trae de combustible, en centavos. */
export interface PrecioEscrito {
  monto: bigint;
  precioConIva: boolean;
  idp: bigint;
  /** El combustible exento de IVA (y lo exento) no lleva IVA que separar. */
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

/** `round(valor × parte / total)` con enteros; los tres son positivos y la mitad sube. */
const proporcion = (valor: bigint, parte: bigint, total: bigint): bigint => (2n * valor * parte + total) / (2n * total);

export function tratamientoDeIva(fiscal: SituacionFiscal): TratamientoDeIva {
  if (fiscal.regimenDeLaEmpresa !== null && !fiscal.empresaConCredito) return 'empresa_sin_credito';
  if (fiscal.regimenDeLaEmpresa === null || fiscal.regimenDelProveedor === null) return 'regimen_desconocido';
  return fiscal.regimenDelProveedor === 'general' ? 'con_credito' : 'proveedor_sin_credito';
}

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
