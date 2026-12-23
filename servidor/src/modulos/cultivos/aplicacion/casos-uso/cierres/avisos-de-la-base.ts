import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import { avisosDeLaCuenta, type AvisoDeLaCuenta } from '../../../dominio/cuenta-de-la-renta.js';
import type { BaseDelContrato } from './calculo-de-la-base.js';

/** La cuenta del contrato y el aviso de lo estimado; nada si el ciclo no tiene cosechas o el contrato no es en porcentaje. */
export function avisosDeLaBase(
  contrato: ContratoDeRenta,
  entrada: { base: BaseDelContrato; unidad: string },
): AvisoDeLaCuenta[] {
  const { base, unidad } = entrada;
  if (base.total === null || contrato.porcentajeDeCosecha === null) return [];
  return avisosDeLaCuenta({ ...base, numero: contrato.numero, porcentaje: contrato.porcentajeDeCosecha, unidad });
}
