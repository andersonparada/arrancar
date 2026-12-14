import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { lineasDelEvento } from '../../../dominio/eventos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { ConsultasDeRecibos } from '../../puertos/puertos-de-recibos.js';

/** Lo que aprobar y anular informan de la planilla: sus líneas agregadas y sus totales en centavos. */
export async function datosDelEvento(
  consultas: Pick<ConsultasDeRecibos, 'lineasParaElEvento' | 'relacionesLiquidadas'>,
  planilla: Readonly<PropiedadesDePlanilla>,
) {
  const { id, empresaId, numero, anio, tipo, fechaDeDevengo, mesDeSeguridadSocial } = planilla;
  return {
    empresaId: empresaId.valor,
    planillaId: id.valor,
    numero,
    anio,
    tipo: tipo === 'complementaria' || tipo === 'finiquito' ? tipo : ('ordinaria' as const),
    fechaDeDevengo,
    mesDeSeguridadSocial,
    lineas: lineasDelEvento(await consultas.lineasParaElEvento(id.valor)),
    relacionesLiquidadas: tipo === 'finiquito' ? await consultas.relacionesLiquidadas(id.valor) : [],
    totales: {
      devengadoCentavos: aCentavos(planilla.totalDevengado),
      descuentosCentavos: aCentavos(planilla.totalDescuentos),
      netoCentavos: aCentavos(planilla.totalNeto),
      aportesCentavos: aCentavos(planilla.totalAportes),
      provisionesCentavos: aCentavos(planilla.totalProvisiones),
    },
  };
}
