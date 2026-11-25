/** Lo que la ayuda de las variables de aprobación dice, palabra por palabra (dictamen del contador, V-6 y V-7). */
export const AYUDA_DE_NIVELES =
  'Dos aprobadores aplican a los cheques, notas y transferencias que se registran en Bancos. Los pagos de Cuentas por pagar llevan dos personas: una autoriza la factura y otra registra el pago.';

export const AYUDA_DE_LOS_TIPOS = 'Los anticipos de Cuentas por liquidar no pasan por aprobación.';

/** Aviso A-9: la solicitud pide más aprobadores de los que hay en la empresa. */
export function avisoDeAprobadoresInsuficientes(requeridos: number, disponibles: number): string {
  const piden = requeridos === 1 ? '1 aprobador distinto de usted' : `${requeridos} aprobadores distintos de usted`;
  const hay = disponibles === 0 ? 'no hay ninguno' : `solo hay ${disponibles}`;
  return `Esta solicitud necesita ${piden} y en la empresa ${hay}. Asigne el permiso «Aprobar solicitudes» a otra persona.`;
}

/** Aviso A-4: notas y transferencias aprobadas que siguen sin la referencia del banco. */
export function avisoDeReferenciasPendientes(cantidad: number, dias: number): string {
  const sujeto = cantidad === 1 ? '1 transferencia o nota aprobada' : `${cantidad} transferencias o notas aprobadas`;
  return `${sujeto} hace más de ${dias} días sin referencia del banco: confirme que se hicieron.`;
}

export const AYUDA_DE_LAS_FIRMAS = 'La aprobación en Arrancar no sustituye las firmas registradas en el banco.';
