import type { ContextoDeCalculo } from './contexto.js';
import { basesDe, esDelParDeCondonacion } from './bases.js';
import { calcularIgssLaboral } from './cuotas.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';

/**
 * La cuota laboral del IGSS que no cupo en el dinero del recibo la asume el patrono (E4; Acuerdo 1421 del IGSS, art. 3:
 * obligación de descontar, y art. 6: la cuota a cargo del patrono; por cotejar con el texto oficial). Nunca se le cobra
 * después al trabajador: la línea de la cuota queda con lo que sí se descontó, sin pendiente, y una línea de aporte del
 * patrono, `igss_laboral_asumida`, lleva el resto; la declaración del IGSS la incluye completa. Si la cuota se bajó a mano,
 * lo asumido es la cuota legal menos la descontada.
 *
 * Por ahora se aplica solo al recibo que lleva el par de una condonación (y al finiquito, en su propio paso); extenderla a
 * todos los recibos es E4 de PL-8g (§37.18).
 */
export function asumirLaCuotaLaboral(lineas: LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  if (!lineas.some((linea) => esDelParDeCondonacion(linea) && linea.tipo === 'ingreso' && linea.monto > 0))
    return lineas;
  const cuota = lineas.find((linea) => linea.naturaleza === 'igss_laboral');
  if (cuota === undefined) return lineas;
  const falta = loQueFaltaDeLaCuota(cuota, calcularIgssLaboral(contexto, basesDe(lineas).seguridadSocial));
  if (falta <= 0) return lineas;
  const asumida = lineaDe(contexto.conceptoDeSistema('igss_laboral_asumida'), {
    monto: falta,
    origen: 'sistema',
    base: cuota.base,
    valor: cuota.valor,
  });
  return [...lineas.map((linea) => (linea === cuota ? { ...cuota, pendienteNoDescontado: 0 } : linea)), asumida];
}

/** Lo que de la cuota no paga el trabajador: lo que no cupo o, si se ajustó a mano, lo que le falta para la cuota legal. */
export const loQueFaltaDeLaCuota = (cuota: LineaCalculada, legal: LineaCalculada | null): number =>
  cuota.origen === 'ajuste_manual' ? (legal?.monto ?? 0) - cuota.monto : cuota.pendienteNoDescontado;
