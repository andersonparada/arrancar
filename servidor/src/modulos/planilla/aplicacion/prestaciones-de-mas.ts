import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { pagosPorRevisar, type PagoDeUnPeriodo } from '../dominio/pagos-de-mas-de-prestacion.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import type { ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import type { LoDebidoDeLaPrestacion } from './lo-debido-de-la-prestacion.js';
import type { LectorDeHistorialDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type {
  ComputoDePrestacion,
  PrestacionesDeLaPlanilla,
} from './puertos/puertos-de-prestaciones-de-la-planilla.js';

/** Un período del que, con esta planilla, se pasa de lo que corresponde (centavos). */
export interface PrestacionDeMas {
  trabajadorId: string;
  nombre: string;
  prestacion: PagoDeUnPeriodo['prestacion'];
  periodo: string;
  /** `null` si no hay de dónde calcularlo y ya había pagos del período. */
  corresponde: number | null;
  pagado: number;
}

export interface DependenciasDePrestacionesDeMas {
  prestaciones: Pick<PrestacionesDeLaPlanilla, 'computos' | 'lineas' | 'recibosPropios'>;
  loDebido: Pick<LoDebidoDeLaPrestacion, 'ejecutar'>;
  historial: Pick<LectorDeHistorialDeFiniquito, 'nombres'>;
}

interface Contexto {
  operador: Operador;
  planilla: Readonly<PropiedadesDePlanilla>;
  computos: ComputoDePrestacion[];
  recibos: Map<string, ReciboHistorico[]>;
}

/**
 * Lo que una planilla paga de aguinaldo o Bono 14 por encima de lo que corresponde, sumando lo ya pagado de la cadena de
 * antigüedad: un cómputo del recibo lo dice; un pago a mano se mide como el finiquito, con la relación del recibo y hasta
 * la fecha de devengo. Lo que no se puede calcular (sin recibos ni salario) solo se señala si ya había pagos del período.
 */
export class PrestacionesDeMas {
  constructor(private readonly dependencias: DependenciasDePrestacionesDeMas) {}

  async de(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>): Promise<PrestacionDeMas[]> {
    const { prestaciones, historial } = this.dependencias;
    const planillaId = planilla.id.valor;
    const pagos = pagosPorRevisar(await prestaciones.lineas(planillaId));
    if (pagos.length === 0) return [];
    const contexto = {
      operador,
      planilla,
      computos: await prestaciones.computos(planillaId),
      recibos: await prestaciones.recibosPropios(planillaId),
    };
    const nombres = await historial.nombres(pagos.map(({ trabajadorId }) => trabajadorId));
    const resultado: PrestacionDeMas[] = [];
    for (const pago of pagos) {
      const medido = await this.medir(contexto, pago);
      if (medido === null || (medido.corresponde !== null && medido.pagado <= medido.corresponde)) continue;
      const { trabajadorId, prestacion, periodo } = pago;
      const nombre = nombres.get(trabajadorId) ?? 'una persona';
      resultado.push({ trabajadorId, nombre, prestacion, periodo, ...medido });
    }
    return resultado;
  }

  private async medir(contexto: Contexto, pago: PagoDeUnPeriodo) {
    const computo = contexto.computos.find(
      (c) => c.relacionId === pago.relacionId && c.prestacion === pago.prestacion && c.periodo === pago.periodo,
    );
    // Lo que las novedades del finiquito pagan a cuenta ya está en lo pagado del cómputo: no se suma dos veces.
    if (computo) return { corresponde: computo.calculado, pagado: computo.yaPagado + pago.monto - pago.aCuenta };
    const debido = await this.dependencias.loDebido.ejecutar(contexto.operador, {
      trabajadorId: pago.trabajadorId,
      prestacion: pago.prestacion,
      periodo: pago.periodo,
      planillaId: contexto.planilla.id.valor,
      relacionId: pago.relacionId,
      fechaDelPago: contexto.planilla.fechaDeDevengo,
      recibosPropios: contexto.recibos.get(pago.trabajadorId) ?? [],
    });
    if (debido === null || (debido.corresponde === null && debido.yaPagado === 0)) return null;
    return { corresponde: debido.corresponde, pagado: debido.yaPagado + pago.monto };
  }
}
