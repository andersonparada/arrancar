import { montoDeCuotasOmitidas } from '../../../dominio/calculo/cuotas.js';
import type { ReciboSinCotizar } from './hechos-de-contingencia.js';

/** Lo que habría sido de cada recibo: las mismas cuotas que provisiona `calcularCuotasOmitidas` (C16), en centavos. */
function cuotasDelRecibo(recibo: ReciboSinCotizar): number {
  const { igssLaboralPct, igssPatronalPct, irtraPct, intecapPct } = recibo;
  return montoDeCuotasOmitidas(
    { igssLaboralPct, igssPatronalPct, irtraPct, intecapPct },
    { base: recibo.base, aplicaIrtra: recibo.aplicaIrtra, aplicaIntecap: recibo.aplicaIntecap },
  );
}

/** Lo omitido de cada persona sin afiliación al IGSS, por su id. */
export function cuotasDeQuienNoTieneIgss(recibos: ReciboSinCotizar[]): Map<string, number> {
  const porPersona = new Map<string, number>();
  for (const recibo of recibos.filter(({ afiliado }) => !afiliado)) {
    porPersona.set(recibo.trabajadorId, (porPersona.get(recibo.trabajadorId) ?? 0) + cuotasDelRecibo(recibo));
  }
  return porPersona;
}

/** Lo omitido de quienes sí están afiliados pero la empresa no cotizó por no estar inscrita. */
export function cuotasDeLaEmpresaNoInscrita(recibos: ReciboSinCotizar[]): number {
  return recibos.filter(({ afiliado }) => afiliado).reduce((suma, recibo) => suma + cuotasDelRecibo(recibo), 0);
}
