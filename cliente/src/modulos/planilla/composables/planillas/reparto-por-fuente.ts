import type { LineaDeRecibo } from '../../servicios/planillas.tipos';

const ROTULOS = [
  ['indemnizacion', 'De la indemnización'],
  ['salarial', 'Del salario'],
  ['aguinaldo', 'Del aguinaldo'],
  ['bono14', 'Del Bono 14'],
] as const;

/**
 * El reparto de un embargo del finiquito por fuente, para mostrarlo bajo su línea: solo cuando tomó de más de una fuente
 * (si fue de una sola, la línea ya lo dice todo). `formato` da el texto del dinero.
 */
export function textoDelReparto(
  linea: Pick<LineaDeRecibo, 'repartoPorFuente'>,
  formato: (monto: string) => string,
): string | null {
  const reparto = linea.repartoPorFuente;
  if (!reparto) return null;
  const usadas = ROTULOS.filter(([fuente]) => Number(reparto[fuente]) > 0);
  if (usadas.length < 2) return null;
  return usadas.map(([fuente, rotulo]) => `${rotulo} ${formato(reparto[fuente])}`).join(' · ');
}
