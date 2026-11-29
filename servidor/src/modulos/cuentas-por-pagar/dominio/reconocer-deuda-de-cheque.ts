import { quetzales } from './avisos.js';
import { DatoDeDecisionInvalido, DeudaSinTipoValido } from './errores-de-cheques-anulados.js';
import { TIPOS_DE_DOCUMENTO, type TipoDeDocumento } from './tipos-de-documento.js';

/** Desde este monto, el pago a alguien sin NIT no se individualiza para la bancarización (Q30,000). */
export const UMBRAL_DE_NIT_EN_CENTAVOS = 3_000_000;

const MAXIMO_DEL_NUMERO = 50;

/** «Cheque 7»: la referencia que Bancos le pone al cheque, o «Cheque s/n». */
const numeroDelCheque = (referencia: string | null): string =>
  /^cheque\s/i.test(referencia ?? '') ? referencia! : `Cheque ${referencia ?? 's/n'}`;

/** El número del cargo: el escrito (1 a 50, sin espacios a los lados) o «Cheque <n> de apertura». */
export function numeroDelCargo(escrito: string | null | undefined, numeroDeCheque: string | null): string {
  const limpio = (escrito ?? '').trim();
  if (limpio.length > MAXIMO_DEL_NUMERO)
    throw new DatoDeDecisionInvalido(
      `El número del documento no puede pasar de ${MAXIMO_DEL_NUMERO} caracteres.`,
      'numero',
    );
  return limpio || `${numeroDelCheque(numeroDeCheque)} de apertura`.slice(0, MAXIMO_DEL_NUMERO);
}

/** El tipo del documento original (por omisión factura); una nota de crédito no es una deuda. */
export function tipoDelCargo(tipo: string | null | undefined): TipoDeDocumento {
  const elegido = tipo ?? 'factura';
  if (elegido === 'nota_de_credito' || !TIPOS_DE_DOCUMENTO.includes(elegido as TipoDeDocumento))
    throw new DeudaSinTipoValido();
  return elegido as TipoDeDocumento;
}

/** El aviso de bancarización: proveedor sin NIT y monto de Q30,000 o más (no bloquea). */
export function avisoDeNitNulo(montoCentavos: number, tieneNit: boolean): string[] {
  if (tieneNit || montoCentavos < UMBRAL_DE_NIT_EN_CENTAVOS) return [];
  return [
    `El proveedor no tiene NIT y la deuda es de ${quetzales(montoCentavos)}. La bancarización exige individualizar al beneficiario de pagos de Q30,000 o más (Decreto 20-2006, art. 20, pendiente de cotejo literal): registre su NIT antes de pagar.`,
  ];
}
