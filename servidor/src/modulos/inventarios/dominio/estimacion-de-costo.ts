import {
  tratamientoDeIva,
  type CostoEstimado,
  type SituacionFiscal,
} from '../../core/compartido/dominio/iva-estimado-de-compra.js';
import { proporcion } from './costeo/escalas.js';

export {
  costoDelPrecioEscrito,
  TRATAMIENTOS_DE_IVA,
  tratamientoDeIva,
  type CostoEstimado,
  type PrecioEscrito,
  type SituacionFiscal,
  type TratamientoDeIva,
} from '../../core/compartido/dominio/iva-estimado-de-compra.js';

export const ORIGENES_DEL_COSTO = ['escrito', 'orden', 'ultima_compra', 'promedio'] as const;

export type OrigenDelCosto = (typeof ORIGENES_DEL_COSTO)[number];

export const AVISO_DE_PROVEEDOR_SIN_REGIMEN =
  'No se sabe el régimen del proveedor: el costo se estimó completo, sin descontar IVA. Complete sus datos fiscales.';

export const AVISO_DE_EMPRESA_SIN_REGIMEN =
  'La empresa no tiene datos fiscales: el costo se estimó completo, sin descontar IVA.';

export function avisoDeRegimen(fiscal: SituacionFiscal): string | null {
  if (tratamientoDeIva(fiscal) !== 'regimen_desconocido') return null;
  return fiscal.regimenDeLaEmpresa === null ? AVISO_DE_EMPRESA_SIN_REGIMEN : AVISO_DE_PROVEEDOR_SIN_REGIMEN;
}

const CIEN_POR_CIENTO = 10_000n;

/** Un costo que sale del kardex ya es neto: solo se calcula el IVA que traería la factura. */
export function costoPropuesto(neto: bigint, fiscal: SituacionFiscal): CostoEstimado {
  const tratamiento = tratamientoDeIva(fiscal);
  const ivaEstimado = tratamiento === 'con_credito' ? proporcion(neto, fiscal.tasaDeIva, CIEN_POR_CIENTO) : 0n;
  return { costo: neto, ivaEstimado, tratamiento };
}
