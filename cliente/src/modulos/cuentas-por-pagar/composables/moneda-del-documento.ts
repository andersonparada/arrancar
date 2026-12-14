import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearMonto, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';

/** Lo que un documento guarda de su moneda: el tipo con que se pasa a quetzales y el total fiscal en quetzales. */
export interface DatosDeMonedaDelDocumento {
  moneda: string;
  tipoDeCambio: string;
  totalEnQuetzales: string;
}

/** Una moneda distinta del quetzal (sin moneda, o `GTQ`, es quetzal). */
export const esMonedaExtranjera = (moneda: string | null | undefined): boolean => !!moneda && moneda !== MONEDA_BASE;

/** La moneda que comparten todos los elementos; `null` si no hay ninguno o si hay de más de una. */
export function monedaComun(monedas: readonly string[]): string | null {
  const distintas = new Set(monedas);
  return distintas.size === 1 ? [...distintas][0]! : null;
}

/**
 * La moneda del documento, el tipo con que se pasa a quetzales y su total fiscal en quetzales; nada si es en quetzales
 * (así lo de siempre no cambia).
 */
export function detallesDeMonedaDelDocumento(documento: DatosDeMonedaDelDocumento): DetalleDeRegistro[] {
  if (!esMonedaExtranjera(documento.moneda)) return [];
  return [
    { etiqueta: 'Moneda', valor: documento.moneda },
    { etiqueta: 'Tipo de cambio', valor: `Q ${formatearTipoDeCambio(documento.tipoDeCambio)}` },
    { etiqueta: 'Total en quetzales', valor: formatearMonto(documento.totalEnQuetzales) },
  ];
}
