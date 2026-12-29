/**
 * Lógica pura: con Bancos, la caja de venta directa solo recibe efectivo (§24.8-E). Se ofrece solo eso, para que nadie
 * llene la venta entera y reciba un rechazo al final; lo demás se vende al crédito y se cobra en «Cobrar».
 */
export const haySoloEfectivo = (esDirecta: boolean, conBancos: boolean): boolean => esDirecta && conBancos;

export const mediosDeLaVenta = <T extends { esEfectivo: boolean }>(medios: T[], soloEfectivo: boolean): T[] =>
  soloEfectivo ? medios.filter(({ esEfectivo }) => esEfectivo) : medios;

export const AVISO_DE_SOLO_EFECTIVO = 'Aquí solo se anota efectivo.';
const COMO_COBRARLO =
  'Si le pagaron por transferencia o depósito, elija "Al crédito" y después "Cobrar", "Depósito en el banco". ' +
  'La factura y el IVA no cambian.';
const SIN_PERMISO = 'Si le pagaron por transferencia o depósito,';

export interface PosibilidadDeFiar {
  /** La condición «Al crédito» se ofrece a quien registra. */
  puedeElegirCredito: boolean;
  creditoEncendido: boolean;
}

/** Qué decir bajo «De contado» y «Mixta», y si se ofrece el botón que pasa la factura al crédito. */
export function avisoDeSoloEfectivo({ puedeElegirCredito, creditoEncendido }: PosibilidadDeFiar) {
  if (puedeElegirCredito) return { texto: `${AVISO_DE_SOLO_EFECTIVO} ${COMO_COBRARLO}`, pasarACredito: true };
  const aQuien = creditoEncendido
    ? 'pida a quien pueda vender al crédito que la registre.'
    : 'pida a quien administra su cuenta que encienda la función Crédito.';
  return { texto: `${AVISO_DE_SOLO_EFECTIVO} ${SIN_PERMISO} ${aQuien}`, pasarACredito: false };
}
