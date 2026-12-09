import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';

/** Un lado de la transferencia: su moneda y lo escrito. */
export interface LadoDeTransferencia {
  moneda: string;
  monto: string | number;
}

/** Si las dos cuentas son de monedas distintas (una conversión de divisas): el destino lleva su propio monto. */
export const cruzaMonedas = (origen: string, destino: string): boolean => origen !== destino;

/** Un entero grande dividido y redondeado desde la mitad (ambos positivos). */
const dividirRedondeando = (numerador: bigint, divisor: bigint): bigint => (numerador * 2n + divisor) / (divisor * 2n);

/**
 * El tipo real de una conversión entre quetzales y otra moneda (quetzales por unidad, 5 decimales), deducido de lo
 * que sale y lo que entra; `null` si ninguna pata es en quetzales (entre dos monedas extranjeras no hay un tipo único)
 * o si falta algún monto válido. Es solo para mostrar: el servidor decide.
 */
export function tipoRealDeducido(origen: LadoDeTransferencia, destino: LadoDeTransferencia): string | null {
  const lados = ladosDeLaConversion(origen, destino);
  if (!lados) return null;
  const q = aCentavos(String(lados.quetzales.monto));
  const e = aCentavos(String(lados.extranjero.monto));
  if (q === null || e === null || q <= 0 || e <= 0) return null;
  const escalado = dividirRedondeando(BigInt(q) * 100000n, BigInt(e));
  const texto = escalado.toString().padStart(6, '0');
  return `${texto.slice(0, -5)}.${texto.slice(-5)}`;
}

/** Cuál lado es en quetzales y cuál en otra moneda; `null` si no hay exactamente uno de cada. */
function ladosDeLaConversion(
  origen: LadoDeTransferencia,
  destino: LadoDeTransferencia,
): { quetzales: LadoDeTransferencia; extranjero: LadoDeTransferencia } | null {
  if (origen.moneda === MONEDA_BASE && destino.moneda !== MONEDA_BASE) {
    return { quetzales: origen, extranjero: destino };
  }
  if (destino.moneda === MONEDA_BASE && origen.moneda !== MONEDA_BASE) {
    return { quetzales: destino, extranjero: origen };
  }
  return null;
}

/** La moneda extranjera de una conversión con quetzales (la que lleva el tipo de referencia); `null` si no hay una sola. */
export function monedaExtranjeraUnica(origen: string, destino: string): string | null {
  const extranjeras = [origen, destino].filter((moneda) => moneda !== MONEDA_BASE);
  return extranjeras.length === 1 && cruzaMonedas(origen, destino) ? extranjeras[0]! : null;
}
