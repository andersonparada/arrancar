import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';

/** El régimen de la empresa en la fecha de cierre, tal como lo dice el historial fiscal del Libro de compras. */
export interface RegimenDeLaEmpresa {
  regimenIva: string;
  regimenIsr: string | null;
}

export type TratoEnElIsr = 'renta_bruta' | 'deducible' | 'no_deducible' | 'sin_efecto' | 'a_revisar' | 'sin_regimen';

export interface SugerenciaFiscal {
  trato: TratoEnElIsr;
  texto: string;
}

/** La leyenda que acompaña toda sugerencia: la decide el contador de la empresa. */
export const LEYENDA_DE_LA_SUGERENCIA = 'Sugerencia para la conciliación del ISR; la decide su contador.';

type Naturaleza = PartidaEnMonedaExtranjera['naturaleza'] | 'reversion_por_anulacion';

const TEXTOS: Record<TratoEnElIsr, string> = {
  renta_bruta: 'Renta bruta (art. 20 de la Ley del ISR).',
  deducible: 'Pérdida deducible (art. 21 num. 28 de la Ley del ISR).',
  no_deducible: 'Pérdida no deducible.',
  sin_efecto: 'Sin efecto en el ISR.',
  a_revisar:
    'Solo es deducible si es compraventa de divisas con un banco supervisado por la SIB: revíselo con su contador.',
  sin_regimen: 'Sin régimen, no se sugiere.',
};

const sugerir = (trato: TratoEnElIsr): SugerenciaFiscal => ({ trato, texto: TEXTOS[trato] });

/** La pérdida no realizada solo se deduce si viene de cuentas por cobrar o por pagar (dictamen §1 y §5). */
function tratoDeLaPerdida(naturaleza: Naturaleza, realizado: boolean): TratoEnElIsr {
  if (naturaleza === 'conversion') return realizado ? 'a_revisar' : 'no_deducible';
  if (naturaleza === 'cuenta_bancaria') return realizado ? 'a_revisar' : 'no_deducible';
  return 'deducible';
}

/**
 * El trato en el ISR del diferencial de una partida según el régimen vigente al cierre (cuadro del dictamen de
 * Multimoneda §5). `null` si el monto es cero. Sin régimen conocido no se sugiere nada.
 */
export function sugerirTratoFiscal(entrada: {
  naturaleza: Naturaleza;
  realizado: boolean;
  montoCentavos: number;
  regimen: RegimenDeLaEmpresa | null;
}): SugerenciaFiscal | null {
  const { naturaleza, realizado, montoCentavos, regimen } = entrada;
  if (montoCentavos === 0 || naturaleza === 'reversion_por_anulacion') return null;
  if (!regimen) return sugerir('sin_regimen');
  if (regimen.regimenIva.startsWith('pequeno_contribuyente')) return sugerir('sin_efecto');
  return sugerir(tratoSegunIsr(regimen.regimenIsr, { naturaleza, realizado, montoCentavos }));
}

function tratoSegunIsr(
  regimenIsr: string | null,
  { naturaleza, realizado, montoCentavos }: { naturaleza: Naturaleza; realizado: boolean; montoCentavos: number },
): TratoEnElIsr {
  if (regimenIsr === 'exento') return 'sin_efecto';
  if (regimenIsr !== 'utilidades' && regimenIsr !== 'opcional_simplificado') return 'sin_regimen';
  if (montoCentavos > 0) return 'renta_bruta';
  return regimenIsr === 'opcional_simplificado' ? 'no_deducible' : tratoDeLaPerdida(naturaleza, realizado);
}
