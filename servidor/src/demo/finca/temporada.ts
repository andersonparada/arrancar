/** De junio a octubre: las labores de la cuadrilla de temporada y lo que por ellas se paga. */
import { enOrdenDeFecha, type Hecho as HechoDeDemo } from '../comunes.js';
import { cuotasPorMes, netosPorQuincena, prestaciones, sabadoDe } from './cifras-de-temporada.js';
import { LABORES_DE_TEMPORADA } from './datos.js';
import type { Finca } from './finca.js';
import { anotarLabor } from './labores.js';
import { pagarConNota, type Egreso } from './notas.js';
import type { PlanDeLaFinca } from './plan.js';
import { FECHA_DE_CORTE_DE_S1 } from './s1.js';

type Hecho = HechoDeDemo<Finca>;

/**
 * La labor lleva la fecha del último día trabajado de su semana. La del corte para silo terminó el viernes, con la
 * picadora: así entra en el costo de lo que se cosecha.
 */
function labores(plan: PlanDeLaFinca): Hecho[] {
  return LABORES_DE_TEMPORADA.map(([semana, lote, tipo, jornales]) => {
    const fecha = plan.diaDe(tipo === 'Corte para silo' ? FECHA_DE_CORTE_DE_S1 : sabadoDe(semana));
    return { fecha, hacer: (finca) => anotarLabor(finca, { fecha, lote, tipo, jornales }) };
  });
}

function pagos(plan: PlanDeLaFinca): Hecho[] {
  const nota = (egreso: Egreso): Hecho => ({ fecha: egreso.fecha, hacer: (finca) => pagarConNota(finca, egreso) });
  const de = (
    lista: { fecha: string; monto: number }[],
    { concepto, referencia }: Pick<Egreso, 'concepto' | 'referencia'>,
  ) => lista.map(({ fecha, monto }) => nota({ fecha: plan.diaDe(fecha), monto, concepto, referencia }));
  return [
    ...de(netosPorQuincena(), { concepto: 'jornales', referencia: 'Jornales de la quincena' }),
    ...de(cuotasPorMes(), { concepto: 'cuotas', referencia: 'IGSS de la cuadrilla de temporada' }),
    ...de(prestaciones(), { concepto: 'prestaciones', referencia: 'Prestaciones de la cuadrilla de temporada' }),
  ];
}

export const hechosDeLaTemporada = (plan: PlanDeLaFinca): Hecho[] => enOrdenDeFecha([...labores(plan), ...pagos(plan)]);
