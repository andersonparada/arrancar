import { and, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AcumuladosDeLaPersona,
  LectorDeAcumulados,
  PlanillaParaLeer,
} from '../../aplicacion/puertos/puertos-de-calculo.js';
import { primerDiaDelMes, sumarDias, ultimoDiaDelMes } from '../../dominio/periodos-de-planilla.js';
import { conceptos } from './conceptos.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';

/** Los recibos vigentes de otras planillas de las personas, entre dos fechas de su período. */
const recibosAjenos = (planilla: PlanillaParaLeer, trabajadorIds: string[], rango: { desde: string; hasta: string }) =>
  and(
    inArray(recibos.trabajadorId, trabajadorIds),
    ne(recibos.planillaId, planilla.planillaId),
    eq(recibos.vigente, true),
    gte(recibos.periodoHasta, rango.desde),
    lte(recibos.periodoHasta, rango.hasta),
  );

/** Lo aplicado en el mes por otras planillas calculadas o aprobadas, por persona y concepto, en centavos. */
async function aplicadoEnElMes(planilla: PlanillaParaLeer, trabajadorIds: string[]) {
  const rango = { desde: primerDiaDelMes(planilla.hasta), hasta: ultimoDiaDelMes(planilla.hasta) };
  return transaccionEnCurso()
    .select({
      trabajadorId: recibos.trabajadorId,
      conceptoId: lineasDeRecibo.conceptoId,
      monto: sql<string>`sum(${lineasDeRecibo.monto})`,
    })
    .from(lineasDeRecibo)
    .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
    .where(recibosAjenos(planilla, trabajadorIds, rango))
    .groupBy(recibos.trabajadorId, lineasDeRecibo.conceptoId);
}

/** Los días pagados sin DPI en el año por planillas ya aprobadas, por persona. */
async function diasSinDocumento(planilla: PlanillaParaLeer, trabajadorIds: string[]) {
  const anio = planilla.hasta.slice(0, 4);
  return transaccionEnCurso()
    .select({ trabajadorId: recibos.trabajadorId, dias: sql<string>`sum(${recibos.diasPagados})` })
    .from(recibos)
    .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
    .where(
      and(
        recibosAjenos(planilla, trabajadorIds, { desde: `${anio}-01-01`, hasta: `${anio}-12-31` }),
        eq(recibos.sinDocumento, true),
        inArray(planillas.estado, ['aprobada', 'pagada']),
      ),
    )
    .groupBy(recibos.trabajadorId);
}

/** Los días de suspensión sin IGSS que otras planillas ya pagaron en la ventana de la misma suspensión, por persona. */
async function diasCubiertos(planilla: PlanillaParaLeer, filtro: { trabajadorIds: string[]; ventana: number }) {
  const rango = { desde: sumarDias(planilla.desde, -filtro.ventana), hasta: sumarDias(planilla.desde, -1) };
  return transaccionEnCurso()
    .select({ trabajadorId: recibos.trabajadorId, dias: sql<string>`sum(${lineasDeRecibo.cantidad})` })
    .from(lineasDeRecibo)
    .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
    .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
    .where(
      and(
        recibosAjenos(planilla, filtro.trabajadorIds, rango),
        eq(conceptos.claveDeSistema, 'pago_por_suspension_sin_igss'),
      ),
    )
    .groupBy(recibos.trabajadorId);
}

const anotar = (
  resultado: Map<string, AcumuladosDeLaPersona>,
  trabajadorId: string,
  datos: Partial<AcumuladosDeLaPersona>,
): void => {
  const acumulado = resultado.get(trabajadorId);
  if (acumulado) Object.assign(acumulado, datos);
};

/** Lo que las otras planillas dicen de cada persona: topes del mes, días sin DPI del año y suspensión ya cubierta. */
export class LectorDeAcumuladosDrizzle implements LectorDeAcumulados {
  async de(
    planilla: PlanillaParaLeer,
    { trabajadorIds, diasDeLaMismaSuspension }: { trabajadorIds: string[]; diasDeLaMismaSuspension: number },
  ): Promise<Map<string, AcumuladosDeLaPersona>> {
    const resultado = new Map<string, AcumuladosDeLaPersona>();
    if (trabajadorIds.length === 0) return resultado;
    for (const id of trabajadorIds) {
      resultado.set(id, { aplicadoEnElMes: new Map(), diasSinDocumentoPrevios: '0', diasYaCubiertos: '0' });
    }
    for (const fila of await aplicadoEnElMes(planilla, trabajadorIds)) {
      resultado.get(fila.trabajadorId)?.aplicadoEnElMes.set(fila.conceptoId, aCentavos(fila.monto));
    }
    const ventana = diasDeLaMismaSuspension;
    const sinDocumento = await diasSinDocumento(planilla, trabajadorIds);
    const cubiertos = await diasCubiertos(planilla, { trabajadorIds, ventana });
    for (const { trabajadorId, dias } of sinDocumento)
      anotar(resultado, trabajadorId, { diasSinDocumentoPrevios: dias });
    for (const { trabajadorId, dias } of cubiertos) anotar(resultado, trabajadorId, { diasYaCubiertos: dias });
    return resultado;
  }
}
