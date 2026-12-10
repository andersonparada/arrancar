import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import { aCentavos, deCentavos } from './centavos.js';

/**
 * La moneda de un movimiento y su equivalente en quetzales, tal como se guardan (diseño de Multimoneda §6.3). El monto
 * del movimiento va en la moneda de su cuenta; aquí queda el tipo usado y lo que vale en quetzales, que no se recalcula
 * salvo que se corrija el movimiento.
 */
export interface ConversionDeMovimiento {
  moneda: string;
  /** Quetzales por una unidad de `moneda`, texto decimal (`"1"` en quetzales). */
  tipoDeCambio: string;
  /** El monto en quetzales con dos decimales (igual a `monto` en quetzales). */
  montoEnQuetzales: string;
  /** El día de la publicación usada, si el tipo es de referencia; nulo en quetzales y si el tipo es acordado. */
  fechaDelTipoDeCambio: string | null;
}

/** El tipo con que se convierte una pata: el de referencia de un día o uno acordado (sin fecha de publicación). */
export interface TipoParaConvertir {
  moneda: string;
  tipo: TipoDeCambio;
  fechaDelTipo: string | null;
}

/** Un movimiento en quetzales: no hay nada que convertir. */
export function enQuetzales(monto: string): ConversionDeMovimiento {
  return {
    moneda: MONEDA_BASE,
    tipoDeCambio: '1',
    montoEnQuetzales: deCentavos(aCentavos(monto)),
    fechaDelTipoDeCambio: null,
  };
}

/**
 * El equivalente en quetzales de `monto` (en la moneda del tipo), con aritmética entera y redondeo desde la mitad.
 * @throws ConversionFueraDeRango si el resultado no cabe.
 */
export function convertirMonto(
  monto: string,
  { moneda, tipo, fechaDelTipo }: TipoParaConvertir,
): ConversionDeMovimiento {
  return {
    moneda,
    tipoDeCambio: tipo.valor,
    montoEnQuetzales: deCentavos(tipo.aQuetzales(aCentavos(monto))),
    fechaDelTipoDeCambio: fechaDelTipo,
  };
}

/** Los cuatro datos de moneda de una conversión (sin nada más que se le pegue). */
export function copiarConversion({
  moneda,
  tipoDeCambio,
  montoEnQuetzales,
  fechaDelTipoDeCambio,
}: ConversionDeMovimiento): ConversionDeMovimiento {
  return { moneda, tipoDeCambio, montoEnQuetzales, fechaDelTipoDeCambio };
}

const FACTOR_DEL_TIPO = 10n ** 8n;
const MAXIMO_DEL_TIPO = 10n ** 16n;

/**
 * El tipo que resulta de lo que de verdad entró o salió: quetzales ÷ moneda extranjera, con 8 decimales y redondeo desde la
 * mitad. Nulo si no es positivo o no cabe en `numeric(16,8)`.
 */
export function tipoDeCambioDeducido(montoEnQuetzales: string, monto: string): TipoDeCambio | null {
  const extranjero = BigInt(aCentavos(monto));
  if (extranjero <= 0n) return null;
  const escalado = (BigInt(aCentavos(montoEnQuetzales)) * FACTOR_DEL_TIPO * 2n + extranjero) / (extranjero * 2n);
  return escalado > 0n && escalado < MAXIMO_DEL_TIPO ? TipoDeCambio.deEscalado(escalado) : null;
}
