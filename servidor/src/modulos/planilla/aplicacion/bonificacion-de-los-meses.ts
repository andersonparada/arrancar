import { primerDiaDelMes, ultimoDiaDelMes } from '../dominio/periodos-de-planilla.js';
import type { Calculados, ReciboDeLaPersona } from './calculados.js';
import type { LectorDeAcumulados, LectorDeConceptosDeCalculo, PlanillaParaLeer } from './puertos/puertos-de-calculo.js';

export interface DependenciasDeLaBonificacionDelGoce {
  conceptos: LectorDeConceptosDeCalculo;
  acumulados: LectorDeAcumulados;
}

export interface MesesDelRecibo {
  planilla: PlanillaParaLeer;
  trabajadorId: string;
  /** Los meses (`AAAA-MM`) en los que el recibo lleva bonificación. */
  meses: readonly string[];
  /** Los recibos de la misma planilla ya calculados. */
  previos: Readonly<Calculados['recibos']>;
}

const deLosPrevios = (previos: readonly ReciboDeLaPersona[], trabajadorId: string, mes: string): number =>
  previos
    .filter(({ persona }) => persona.trabajadorId === trabajadorId)
    .flatMap(({ recibo }) => recibo.lineas)
    .filter(({ naturaleza, fecha }) => naturaleza === 'bonificacion_incentivo' && fecha?.startsWith(mes))
    .reduce((suma, { monto }) => suma + monto, 0);

/** La bonificación de cada mes del recibo que ya pagan otras planillas, más la de los recibos anteriores de esta. */
export async function bonificacionDeLosMeses(
  { acumulados, conceptos }: DependenciasDeLaBonificacionDelGoce,
  { planilla, trabajadorId, meses, previos }: MesesDelRecibo,
): Promise<Map<string, number>> {
  const bono = (await conceptos.todos()).find((c) => c.claveDeSistema === 'bonificacion_incentivo');
  const porMes = new Map<string, number>();
  for (const mes of meses) {
    const primero = primerDiaDelMes(`${mes}-01`);
    const delMes = { ...planilla, desde: primero, hasta: ultimoDiaDelMes(primero) };
    const filtro = { trabajadorIds: [trabajadorId], diasDeLaMismaSuspension: 0 };
    const aplicado = (await acumulados.de(delMes, filtro)).get(trabajadorId)?.aplicadoEnElMes;
    porMes.set(mes, (aplicado?.get(bono?.id ?? '') ?? 0) + deLosPrevios(previos, trabajadorId, mes));
  }
  return porMes;
}
