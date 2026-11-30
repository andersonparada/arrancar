import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import { requiereConfirmacion, type TipoVigenteDeLaOperacion } from '@/modulos/core/utilidades/tipo-de-la-operacion';

/** Cómo se rotula un monto del formulario: «Q» para el quetzal y el código (`USD`) para las demás monedas. */
export const marcaDeMoneda = (moneda: string): string => (moneda === MONEDA_BASE ? 'Q' : moneda);

/** Si el documento está en una moneda distinta del quetzal. */
export const esMonedaExtranjera = (moneda: string): boolean => !!moneda && moneda !== MONEDA_BASE;

/**
 * Lo que falta de la moneda para poder registrar: en quetzales nada; en otra moneda, que haya tipo de cambio para la
 * fecha de emisión y, si es de un día anterior por falta de publicación, que el operador lo confirme.
 */
export function pendientesDeMoneda(
  moneda: string,
  tipo: TipoVigenteDeLaOperacion | null,
  confirmado: boolean,
): string[] {
  if (!esMonedaExtranjera(moneda)) return [];
  if (!tipo) return [`esperar el tipo de cambio de ${moneda} o pedir a soporte que lo cargue`];
  return requiereConfirmacion(tipo) && !confirmado ? ['confirmar el uso del tipo de cambio del día anterior'] : [];
}

/** El cuerpo de moneda: en quetzales no se manda nada (el servidor los toma por omisión). */
export function monedaParaElCuerpo(moneda: string, confirmarTipoAnterior: boolean) {
  return esMonedaExtranjera(moneda) ? { moneda, confirmarTipoAnterior } : {};
}
