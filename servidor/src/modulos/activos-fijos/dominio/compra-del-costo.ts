import type { CompraDelCosto } from '../../core/contratos/activos-fijos-puente.contratos.js';
import type { LineaCapitalizable } from './linea-capitalizable.js';

/**
 * El IVA no acreditable que acompaña a lo capitalizado de la línea **hasta** `acumulado`. Los costos parciales lo toman
 * por diferencia de acumulados, así que la suma de todos cierra al centavo (la misma fórmula que usa Inventarios).
 */
export function ivaNoAcreditableHasta(linea: LineaCapitalizable, acumulado: number): number {
  const costo = BigInt(linea.costoCentavos);
  if (costo <= 0n) return 0;
  const aplicado = BigInt(Math.abs(acumulado));
  const tope = aplicado < costo ? aplicado : costo;
  return Number((BigInt(linea.ivaNoAcreditableCentavos) * tope * 2n + costo) / (costo * 2n));
}

/** Lo que Contabilidad necesita saber de la parte `montoCentavos` de una línea; `antes` es lo ya capitalizado de ella. */
export function compraDeLaParte(
  linea: LineaCapitalizable,
  { antes, montoCentavos }: { antes: number; montoCentavos: number },
): CompraDelCosto {
  const iva = ivaNoAcreditableHasta(linea, antes + montoCentavos) - ivaNoAcreditableHasta(linea, antes);
  return {
    documentoId: linea.documentoId,
    lineaId: linea.lineaId,
    conceptoDeCompraId: linea.conceptoId,
    esNotaDeCredito: linea.tipoDeDocumento === 'nota_de_credito',
    enPuente: linea.esActivoFijo,
    costoCentavos: Math.abs(montoCentavos),
    ivaNoAcreditableCentavos: Math.abs(iva),
    emisionDeLaFacturaAfectada: linea.emisionDeLaFacturaAfectada,
  };
}
