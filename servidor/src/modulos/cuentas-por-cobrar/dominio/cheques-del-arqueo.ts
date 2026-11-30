import { ChequesInvalidos, OtrosMediosInvalidos } from './errores-de-arqueos.js';

/** Un cheque contado uno por uno (§5.2): número, banco y monto en centavos. */
export interface ChequeContado {
  numero: string;
  banco: string;
  montoCentavos: number;
}

/** Lo que declara el cajero de un medio que no es efectivo ni cheque (tarjeta, transferencia…). */
export interface MedioDeclarado {
  medioId: string;
  montoCentavos: number;
}

const MAXIMO_DE_CHEQUES = 200;
const MAXIMO_DE_MEDIOS = 20;
const MONTO_MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

const montoValido = (centavos: number) =>
  Number.isSafeInteger(centavos) && centavos > 0 && centavos <= MONTO_MAXIMO_EN_CENTAVOS;

/** El texto sin espacios en las puntas, de 1 a `maximo` caracteres; nulo si no cabe. */
function textoAcotado(valor: string, maximo: number): string | null {
  const texto = valor.trim();
  return texto.length >= 1 && texto.length <= maximo ? texto : null;
}

function normalizarCheque(cheque: ChequeContado): ChequeContado {
  const numero = textoAcotado(cheque.numero, 30);
  const banco = textoAcotado(cheque.banco, 60);
  if (!numero || !banco) throw new ChequesInvalidos('Cada cheque lleva su número y su banco.');
  if (!montoValido(cheque.montoCentavos)) throw new ChequesInvalidos('El monto de cada cheque es mayor que cero.');
  return { numero, banco, montoCentavos: cheque.montoCentavos };
}

/**
 * Los cheques listos para guardar, en el orden en que se contaron.
 * @throws ChequesInvalidos si son más de 200, falta un dato, o un mismo cheque (banco y número) se cuenta dos veces.
 */
export function normalizarLosCheques(cheques: readonly ChequeContado[]): ChequeContado[] {
  if (cheques.length > MAXIMO_DE_CHEQUES) throw new ChequesInvalidos(`Hasta ${MAXIMO_DE_CHEQUES} cheques por arqueo.`);
  const normalizados = cheques.map(normalizarCheque);
  const claves = new Set(normalizados.map(({ banco, numero }) => `${banco.toLowerCase()}|${numero.toLowerCase()}`));
  if (claves.size !== normalizados.length) throw new ChequesInvalidos('Un cheque aparece dos veces.');
  return normalizados;
}

/** Lo contado en cheques, en centavos. */
export const totalDeCheques = (cheques: readonly ChequeContado[]): number =>
  cheques.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);

/**
 * Los otros medios declarados, uno por medio.
 * @throws OtrosMediosInvalidos si son más de 20, un monto no es positivo o un medio se repite.
 */
export function normalizarOtrosMedios(medios: readonly MedioDeclarado[]): MedioDeclarado[] {
  if (medios.length > MAXIMO_DE_MEDIOS) throw new OtrosMediosInvalidos(`Hasta ${MAXIMO_DE_MEDIOS} medios por arqueo.`);
  if (medios.some(({ montoCentavos }) => !montoValido(montoCentavos))) {
    throw new OtrosMediosInvalidos('El monto de cada medio es mayor que cero.');
  }
  if (new Set(medios.map(({ medioId }) => medioId)).size !== medios.length) {
    throw new OtrosMediosInvalidos('Un medio aparece dos veces.');
  }
  return medios.map(({ medioId, montoCentavos }) => ({ medioId, montoCentavos }));
}
