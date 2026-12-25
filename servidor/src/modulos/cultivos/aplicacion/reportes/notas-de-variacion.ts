import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ManoDeObraFueraDelCiclo } from '../puertos/reportes.js';

function nota(frase: string, siembras: readonly ManoDeObraFueraDelCiclo[]): string[] {
  if (siembras.length === 0) return [];
  const total = Math.abs(siembras.reduce((suma, { centavos }) => suma + centavos, 0));
  return [`${frase}: Q${deCentavos(total)} (${siembras.map(({ ciclo }) => ciclo).join(', ')}).`];
}

/**
 * La mano de obra que la planilla aprobó o anuló con la siembra ya cerrada no cambia lo cosechado ni su costo: se dice
 * aparte, para que la ganancia no se lea como completa. Sin columnas de margen, no lo nombra.
 */
export function notasDeVariacion(siembras: readonly ManoDeObraFueraDelCiclo[], conMargen: boolean): string[] {
  const donde = conMargen ? 'en el margen' : 'en el costo de la siembra';
  return [
    ...nota(
      `Mano de obra que llegó con la siembra ya cerrada y no está restada ${donde}`,
      siembras.filter(({ centavos }) => centavos > 0),
    ),
    ...nota(
      `Mano de obra anulada con la siembra ya cerrada que sigue restada ${donde}`,
      siembras.filter(({ centavos }) => centavos < 0),
    ),
  ];
}
