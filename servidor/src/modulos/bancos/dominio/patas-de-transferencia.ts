import { aCentavos, deCentavos } from './centavos.js';
import {
  convertirMonto,
  enQuetzales,
  tipoDeCambioDeducido,
  type ConversionDeMovimiento,
  type TipoParaConvertir,
} from './conversion-de-movimiento.js';
import { MontoInvalido } from './errores.js';
import { MontoDestinoNoCoincide, MontoDestinoObligatorio } from './errores-de-moneda.js';

/** Hasta cuánto puede alejarse lo escrito de la referencia del día sin pedir confirmación: 2 % (§7.2 punto 4). */
const DESVIACION_MAXIMA_EN_PUNTOS_BASE = 200;

/** Una pata de la transferencia: la moneda de su cuenta y, si es extranjera, el tipo de referencia de la fecha. */
export type PataDeReferencia = { moneda: string; referencia: TipoParaConvertir | null };

export interface EntradaDePatas {
  /** Lo que sale de la cuenta origen, en su moneda. */
  monto: string;
  /** Lo que entra a la cuenta destino, en su moneda; nulo si las dos cuentas son de la misma moneda. */
  montoDestino: string | null;
  origen: PataDeReferencia;
  destino: PataDeReferencia;
}

/** Cada pata de la transferencia con su equivalente en quetzales, y lo que ganó o perdió la conversión. */
export interface PatasDeTransferencia {
  origen: ConversionDeMovimiento;
  destino: ConversionDeMovimiento;
  /** Lo que entró a la cuenta destino, con dos decimales. */
  montoDestino: string;
  /** Equivalente de la pata destino menos el de la origen, en quetzales: positivo es ganancia. */
  diferencialEnQuetzales: string;
}

const convertirPata = (monto: string, { moneda, referencia }: PataDeReferencia): ConversionDeMovimiento =>
  referencia ? convertirMonto(monto, referencia) : { ...enQuetzales(monto), moneda };

/** Lo que entra a la cuenta destino: lo mismo que sale si las monedas son iguales; si no, lo que el usuario escribió. */
function montoQueEntra({ monto, montoDestino, origen, destino }: EntradaDePatas): string {
  if (origen.moneda === destino.moneda) {
    if (montoDestino !== null && aCentavos(montoDestino) !== aCentavos(monto)) throw new MontoDestinoNoCoincide();
    return deCentavos(aCentavos(monto));
  }
  if (montoDestino === null) throw new MontoDestinoObligatorio();
  if (aCentavos(montoDestino) <= 0) throw new MontoInvalido();
  return deCentavos(aCentavos(montoDestino));
}

/**
 * Las dos patas de una transferencia, cada una al tipo de referencia de su moneda (la pata en quetzales, a su monto) y el
 * diferencial de la conversión. Con monedas iguales no hay diferencial.
 * @throws MontoDestinoObligatorio o MontoDestinoNoCoincide si lo que entra no va con las monedas; MontoInvalido si no es positivo.
 */
export function calcularPatas(entrada: EntradaDePatas): PatasDeTransferencia {
  const montoDestino = montoQueEntra(entrada);
  const origen = convertirPata(entrada.monto, entrada.origen);
  const destino = convertirPata(montoDestino, entrada.destino);
  const diferencial = aCentavos(destino.montoEnQuetzales) - aCentavos(origen.montoEnQuetzales);
  return { origen, destino, montoDestino, diferencialEnQuetzales: deCentavos(diferencial) };
}

/** Cuánto se aleja el diferencial del equivalente de lo que salió, en puntos base (1 % = 100). */
function desviacionEnPuntosBase({ origen, destino }: PatasDeTransferencia): number {
  const salido = aCentavos(origen.montoEnQuetzales);
  if (salido === 0) return 0;
  return Math.round((Math.abs(aCentavos(destino.montoEnQuetzales) - salido) * 10_000) / salido);
}

/** Si lo escrito se aleja de la referencia del día más del 2 %: la pantalla debe pedir confirmación. */
export function superaLaDesviacionPermitida(patas: PatasDeTransferencia): boolean {
  return desviacionEnPuntosBase(patas) > DESVIACION_MAXIMA_EN_PUNTOS_BASE;
}

/** La desviación en porcentaje con dos decimales, para el mensaje. */
export function desviacionEnPorcentaje(patas: PatasDeTransferencia): string {
  return (desviacionEnPuntosBase(patas) / 100).toFixed(2);
}

/**
 * El tipo real deducido (quetzales por una unidad extranjera) cuando una pata es en quetzales y la otra no; nulo si las dos
 * son extranjeras (no hay un solo tipo) o si no cabe.
 */
export function tipoRealDeducido(patas: PatasDeTransferencia, montoOrigen: string): string | null {
  const origenEsQuetzal = patas.origen.moneda === 'GTQ';
  if (origenEsQuetzal === (patas.destino.moneda === 'GTQ')) return null;
  const quetzales = origenEsQuetzal ? patas.origen.montoEnQuetzales : patas.destino.montoEnQuetzales;
  return tipoDeCambioDeducido(quetzales, origenEsQuetzal ? patas.montoDestino : montoOrigen)?.valor ?? null;
}
