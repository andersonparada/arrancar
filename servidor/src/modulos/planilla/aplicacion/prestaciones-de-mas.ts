import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  pagosPorRevisar,
  type LineaDePrestacion,
  type PagoDeUnPeriodo,
} from '../dominio/pagos-de-mas-de-prestacion.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import type { ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import { seTolera } from '../dominio/tolerancia-de-prestacion-de-mas.js';
import type { LoDebidoDeLaPrestacion } from './lo-debido-de-la-prestacion.js';
import type { PoliticaDePrestaciones } from './puertos/puertos-de-pagos-de-prestacion.js';
import type { LectorDeHistorialDeFiniquito, LectorDeRelacionesPorLiquidar } from './puertos/puertos-de-finiquito.js';
import type {
  ComputoDePrestacion,
  PrestacionesDeLaPlanilla,
} from './puertos/puertos-de-prestaciones-de-la-planilla.js';

/** Un período del que, con esta planilla, se pasa de lo que corresponde (centavos). */
export interface PrestacionDeMas {
  trabajadorId: string;
  relacionId: string;
  nombre: string;
  prestacion: PagoDeUnPeriodo['prestacion'];
  periodo: string;
  /** `null` si no hay de dónde calcularlo y ya había pagos del período. */
  corresponde: number | null;
  pagado: number;
  /** El exceso lo dice el cómputo del finiquito: ya estaba pagado y ninguna línea lo señala, así que no se descontó. */
  deComputo: boolean;
  /** Desde cuándo cuenta su antigüedad, solo si el período terminó antes (corresponde Q0). */
  ingreso?: string;
  /** El exceso es tan pequeño que no pide motivo (`seTolera`); igual se dice y se audita. */
  tolerada: boolean;
}

/** Un exceso antes de ponerle el nombre de la persona y decir si se tolera. */
type Exceso = Omit<PrestacionDeMas, 'nombre' | 'tolerada'>;

export interface DependenciasDePrestacionesDeMas {
  prestaciones: Pick<PrestacionesDeLaPlanilla, 'computos' | 'lineas' | 'recibosPropios'>;
  loDebido: Pick<LoDebidoDeLaPrestacion, 'ejecutar'>;
  historial: Pick<LectorDeHistorialDeFiniquito, 'nombres'>;
  relaciones: Pick<LectorDeRelacionesPorLiquidar, 'recibenLoPosterior'>;
  politica: Pick<PoliticaDePrestaciones, 'toleranciaDeMas'>;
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
    const { prestaciones } = this.dependencias;
    const lineas = await prestaciones.lineas(planilla.id.valor);
    const computos = await prestaciones.computos(planilla.id.valor);
    const pagos = pagosPorRevisar(await this.conQuienLasResta(lineas, computos));
    const porLineas = await this.deLasLineas({ operador, planilla, computos }, pagos);
    const excesos = [...porLineas, ...sinDescontar(computos, pagos)];
    return excesos.length === 0 ? [] : this.presentar(operador, excesos);
  }

  private async presentar(operador: Operador, excesos: Exceso[]): Promise<PrestacionDeMas[]> {
    const porcentaje = await this.dependencias.politica.toleranciaDeMas(operador);
    const nombres = await this.dependencias.historial.nombres(excesos.map(({ trabajadorId }) => trabajadorId));
    return excesos.map((exceso) => ({
      ...exceso,
      nombre: nombres.get(exceso.trabajadorId) ?? 'una persona',
      tolerada: seTolera(exceso, porcentaje),
    }));
  }

  private async deLasLineas(datos: Omit<Contexto, 'recibos'>, pagos: PagoDeUnPeriodo[]): Promise<Exceso[]> {
    if (pagos.length === 0) return [];
    const recibos = await this.dependencias.prestaciones.recibosPropios(datos.planilla.id.valor);
    const resultado: Exceso[] = [];
    for (const pago of pagos) {
      const medido = await this.medir({ ...datos, recibos }, pago);
      if (medido === null || (medido.corresponde !== null && medido.pagado <= medido.corresponde)) continue;
      const { trabajadorId, relacionId, prestacion, periodo } = pago;
      resultado.push({ trabajadorId, relacionId, prestacion, periodo, deComputo: false, ...medido });
    }
    return resultado;
  }

  /**
   * Lo que paga un período cerrado antes de que empezara la relación de su recibo se mide con el cómputo de la que lo
   * resta, si esta planilla lo tiene (la misma regla del cálculo).
   */
  private async conQuienLasResta(
    lineas: LineaDePrestacion[],
    computos: ComputoDePrestacion[],
  ): Promise<LineaDePrestacion[]> {
    if (computos.length === 0) return lineas;
    const reciben = await this.dependencias.relaciones.recibenLoPosterior(lineas);
    return lineas.map((linea, i) => {
      const suComputo = computos.some(
        (c) => c.relacionId === reciben[i] && c.prestacion === linea.prestacion && c.periodo === linea.periodo,
      );
      return suComputo ? { ...linea, relacionId: reciben[i]! } : linea;
    });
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
    const { corresponde, yaPagado, ingresoPosterior: ingreso } = debido;
    return { corresponde, pagado: yaPagado + pago.monto, ...(ingreso && { ingreso }) };
  }
}

type Periodo = Pick<PagoDeUnPeriodo, 'relacionId' | 'prestacion' | 'periodo'>;

const elMismo = (uno: Periodo, otro: Periodo): boolean =>
  uno.relacionId === otro.relacionId && uno.prestacion === otro.prestacion && uno.periodo === otro.periodo;

/**
 * Los cómputos con más pagado que calculado de un período que no midió ninguna línea: el finiquito dio Q0 de él, así que
 * no tiene línea, pero la diferencia existe y no se descontó. Si hay línea, manda su medida: el `yaPagado` del cómputo
 * cuenta la novedad del recibo por su monto aunque la línea se haya ajustado a mano.
 */
const sinDescontar = (computos: ComputoDePrestacion[], medidos: PagoDeUnPeriodo[]): Exceso[] =>
  computos
    .filter((computo) => computo.yaPagado > computo.calculado && !medidos.some((pago) => elMismo(pago, computo)))
    .map(({ calculado, yaPagado, ...computo }) => ({
      ...computo,
      corresponde: calculado,
      pagado: yaPagado,
      deComputo: true,
    }));
