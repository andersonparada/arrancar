import { deCentavosConMiles } from '../../../core/compartido/dominio/centavos.js';
import type { ManoDeObraFueraDelCiclo } from '../puertos/reportes.js';

function nota(frase: string, siembras: readonly ManoDeObraFueraDelCiclo[]): string[] {
  if (siembras.length === 0) return [];
  const total = Math.abs(siembras.reduce((suma, { centavos }) => suma + centavos, 0));
  return [`${frase}: Q${deCentavosConMiles(total)} (${siembras.map(({ ciclo }) => ciclo).join(', ')}).`];
}

const ACUMULADO = 'Esa mano de obra es la acumulada de cada siembra hasta hoy, no solo la del período del reporte.';

/**
 * La mano de obra que la planilla aprobó o anuló con la siembra ya cerrada no cambia lo cosechado ni su costo: se dice
 * aparte, para que la ganancia no se lea como completa. Sin columnas de margen, no lo nombra.
 */
export function notasDeVariacion(siembras: readonly ManoDeObraFueraDelCiclo[], conMargen: boolean): string[] {
  const falta = conMargen ? 'no está restada en el margen' : 'no está sumada al costo de la siembra';
  const sigue = conMargen ? 'sigue restada en el margen' : 'sigue sumada en el costo de la siembra';
  const notas = [
    ...nota(
      `Mano de obra que llegó con la siembra ya cerrada y ${falta}`,
      siembras.filter(({ centavos }) => centavos > 0),
    ),
    ...nota(
      `Mano de obra anulada con la siembra ya cerrada que ${sigue}`,
      siembras.filter(({ centavos }) => centavos < 0),
    ),
  ];
  return notas.length ? [...notas, ACUMULADO] : [];
}
