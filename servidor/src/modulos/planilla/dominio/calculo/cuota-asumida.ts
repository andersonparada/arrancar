import type { ContextoDeCalculo } from './contexto.js';
import { esDelParDeCondonacion } from './bases.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';

/**
 * La cuota laboral del IGSS que no cupo en el dinero del recibo la asume el patrono (E4; Acuerdo 1421 del IGSS, art. 4: se
 * descuenta al pagar el salario, y art. 6, párrafo 2: lo no descontado a tiempo es de cargo exclusivo del patrono). Nunca se
 * le cobra después al trabajador: la línea de la cuota queda con lo que sí se descontó, sin pendiente, y una línea de aporte
 * del patrono, `igss_laboral_asumida`, lleva el resto; la declaración del IGSS la incluye completa.
 *
 * Por ahora se aplica solo al recibo que lleva el par de una condonación, donde el IGSS se calcula sobre más de lo que se
 * paga en dinero; el paso corto del motor que la extiende a todos los recibos está en el diseño (§37.15).
 */
export function asumirLaCuotaLaboral(lineas: LineaCalculada[], contexto: ContextoDeCalculo): LineaCalculada[] {
  if (!lineas.some((linea) => esDelParDeCondonacion(linea) && linea.tipo === 'ingreso' && linea.monto > 0))
    return lineas;
  const cuota = lineas.find((linea) => linea.naturaleza === 'igss_laboral' && linea.pendienteNoDescontado > 0);
  if (cuota === undefined) return lineas;
  const asumida = lineaDe(contexto.conceptoDeSistema('igss_laboral_asumida'), {
    monto: cuota.pendienteNoDescontado,
    origen: 'sistema',
    base: cuota.base,
    valor: cuota.valor,
  });
  return [...lineas.map((linea) => (linea === cuota ? { ...cuota, pendienteNoDescontado: 0 } : linea)), asumida];
}
