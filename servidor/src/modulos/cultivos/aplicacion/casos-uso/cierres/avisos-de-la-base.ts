import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { BaseDelContrato } from '../../../dominio/base-del-contrato.js';
import { avisosDeLaCuenta, type AvisoDeLaCuenta } from '../../../dominio/cuenta-de-la-renta.js';

/** La cuenta del contrato y el aviso de lo estimado; nada si el ciclo no tiene cosechas o el contrato no es en porcentaje. */
export function avisosDeLaBase(
  contrato: ContratoDeRenta,
  entrada: { base: BaseDelContrato; unidad: string; producto: string },
): AvisoDeLaCuenta[] {
  const { base, unidad, producto } = entrada;
  if (base.total === null || contrato.porcentajeDeCosecha === null) return [];
  const { contraparte: arrendante, numero, porcentajeDeCosecha: porcentaje } = contrato;
  return avisosDeLaCuenta({ ...base, arrendante, numero, porcentaje, unidad, producto });
}
