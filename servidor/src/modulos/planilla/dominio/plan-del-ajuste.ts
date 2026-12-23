import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { AjusteSobreElPlan } from './errores-de-planilla.js';

/** Lo que se ajusta de un anticipo o de una deuda por daños, contra la cuota de su plan (centavos). */
export interface AjusteContraElPlan {
  /** `null` si la línea no tiene plazo mínimo. */
  cuotaDelPlan: number | null;
  montoActual: number;
  monto: number;
  /** Número o fecha del papel en que la persona pide pagar antes. */
  peticionDePagoAnticipado: string | undefined;
}

/**
 * Sin petición escrita de pago anticipado, a mano no se sube la línea por encima de la cuota del plan. Bajarla, o dejar
 * menos de lo que ya estaba, siempre se puede.
 * @throws AjusteSobreElPlan
 */
export function exigirAjusteDentroDelPlan(ajuste: AjusteContraElPlan): void {
  const { cuotaDelPlan, montoActual, monto, peticionDePagoAnticipado } = ajuste;
  if (cuotaDelPlan === null || peticionDePagoAnticipado !== undefined) return;
  if (monto <= cuotaDelPlan || monto <= montoActual) return;
  throw new AjusteSobreElPlan(
    `La cuota de este descuento no pasa de Q${deCentavos(cuotaDelPlan)} por planilla. Solo puede cobrarse más si la ` +
      'persona pidió por escrito pagar antes: indique el número o la fecha de ese papel.',
  );
}

/** El motivo del ajuste con la constancia del pago anticipado, para que quede en la línea y en la auditoría. */
export const motivoConPeticion = (motivo: string, peticion: string | undefined): string =>
  peticion === undefined ? motivo : `${motivo} (Petición escrita de pago anticipado: ${peticion})`;
