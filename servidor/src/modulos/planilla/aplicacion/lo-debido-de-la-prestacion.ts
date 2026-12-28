import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { computoDelPeriodo } from '../dominio/calculo/finiquito/aguinaldo-y-bono-14.js';
import { corteDeLoDebido } from '../dominio/corte-de-lo-debido.js';
import { finDelPeriodoDeLaPrestacion } from '../dominio/calculo/finiquito/fechas.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { EntradaDeFiniquito, ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import type { PrestacionAnual } from '../dominio/periodo-de-prestacion.js';
import { historialDeLaCadena } from './historial-de-la-cadena.js';
import { entradaDeFiniquito, leerCifrasDeFiniquito, type RelacionParaElArmador } from './armador-de-finiquito.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { LectorDeHistorialDeFiniquito, PoliticasDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type {
  LectorDeRelacionDeLaPersona,
  PoliticaDePrestaciones,
  RelacionParaLoDebido,
} from './puertos/puertos-de-pagos-de-prestacion.js';

export interface DependenciasDeLoDebido {
  relaciones: LectorDeRelacionDeLaPersona;
  historial: Pick<LectorDeHistorialDeFiniquito, 'historial'>;
  politicas: PoliticasDeFiniquito;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  prestaciones: PoliticaDePrestaciones;
}

/**
 * Lo que le corresponde a la persona de un período hasta el corte y lo que ya se le pagó de todo el período (recibos, saldo
 * inicial y finiquito), en centavos.
 */
export interface LoDebidoDeUnPeriodo {
  /** `null` si no hay de dónde calcularlo (sin recibos ni salario). Cero es un dato: el período ya estaba pagado. */
  corresponde: number | null;
  yaPagado: number;
  /** `true` si se calculó hasta la fecha del pago porque el período aún corre. */
  abierto: boolean;
  /** El último día del período de la prestación. */
  finDelPeriodo: string;
  /** La fecha de su antigüedad, solo si es posterior al período: entonces corresponde Q0. */
  ingresoPosterior?: string;
}

/** Lo que se pide: la persona, el período y la fecha del pago que se compara. */
export interface PedidoDeLoDebido {
  trabajadorId: string;
  prestacion: PrestacionAnual;
  periodo: string;
  planillaId: string;
  fechaDelPago: string;
  /** La relación del recibo que paga; sin ella (la captura), la de la fecha del pago. */
  relacionId?: string;
  /** Lo ganado en la propia planilla, que el historial no trae porque todavía no está aprobada. */
  recibosPropios?: ReciboHistorico[];
}

const SIN_HISTORIAL = { recibos: [], pagos: [], goces: [], provisiones: [] };

/**
 * Lo que le corresponde a una persona de un período de aguinaldo o Bono 14: el mismo cálculo del finiquito
 * (`computoDelPeriodo`), cortado en la fecha del pago, en el fin del período o en el fin de la relación, la más temprana
 * (`corteDeLoDebido`). Sirve para avisar de un pago de más.
 */
export class LoDebidoDeLaPrestacion {
  constructor(private readonly dependencias: DependenciasDeLoDebido) {}

  /**
   * `null` si la persona no tenía relación en el período o falta una cifra de la ley: el aviso es solo una ayuda y nunca
   * impide cargar el pago.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeLoDebido): Promise<LoDebidoDeUnPeriodo | null> {
    const finDelPeriodo = finDelPeriodoDeLaPrestacion(pedido.periodo);
    const relacion = await this.relacionDe(pedido, finDelPeriodo);
    if (relacion === null) return null;
    if (relacion.antiguedadDesde > finDelPeriodo) return this.soloLoPagado(relacion, { ...pedido, finDelPeriodo });
    const corte = corteDeLoDebido({
      fechaDelPago: pedido.fechaDelPago,
      finDelPeriodo,
      finDeLaRelacion: relacion.fechaDeFin,
      tolerarUltimoMes: await this.dependencias.prestaciones.tolerarUltimoMes(operador),
    });
    try {
      const entrada = await this.entrada(operador, { ...pedido, relacion: { ...relacion, fechaDeFin: corte.fecha } });
      entrada.historial = [...entrada.historial, ...(pedido.recibosPropios ?? [])];
      return this.computar(entrada, { ...pedido, ...corte, finDelPeriodo });
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }

  private relacionDe({ trabajadorId, periodo, fechaDelPago, relacionId }: PedidoDeLoDebido, hasta: string) {
    return this.dependencias.relaciones.queCubre({ trabajadorId, desde: periodo, hasta, fechaDelPago, relacionId });
  }

  /**
   * La relación empezó después del período y ninguna otra lo toca: corresponde Q0 (no hay cifras que leer) y lo ya pagado
   * de él se sigue viendo.
   */
  private async soloLoPagado(
    relacion: RelacionParaLoDebido,
    pedido: PedidoDeLoDebido & { finDelPeriodo: string },
  ): Promise<LoDebidoDeUnPeriodo> {
    const { trabajadorId, planillaId, prestacion, periodo, finDelPeriodo } = pedido;
    const historial = (await this.dependencias.historial.historial(planillaId, [trabajadorId])).get(trabajadorId);
    const yaPagado = historialDeLaCadena(historial ?? SIN_HISTORIAL, relacion)
      .pagos.filter((pago) => pago.prestacion === prestacion && pago.periodo === periodo)
      .reduce((suma, { monto }) => suma + monto, 0);
    const ingresoPosterior = relacion.antiguedadDesde;
    return { corresponde: 0, yaPagado, abierto: false, finDelPeriodo, ingresoPosterior };
  }

  private async entrada(
    operador: Operador,
    datos: { trabajadorId: string; planillaId: string; relacion: RelacionParaElArmador },
  ): Promise<EntradaDeFiniquito> {
    const { historial, politicas, cifras } = this.dependencias;
    const { trabajadorId, planillaId, relacion } = datos;
    return entradaDeFiniquito(relacion, {
      historial: (await historial.historial(planillaId, [trabajadorId])).get(trabajadorId) ?? SIN_HISTORIAL,
      politica: await politicas.leer(operador),
      cifras: await leerCifrasDeFiniquito(cifras, relacion.fechaDeFin),
    });
  }

  private computar(
    entrada: EntradaDeFiniquito,
    datos: { prestacion: PrestacionAnual; periodo: string; abierto: boolean; finDelPeriodo: string },
  ): LoDebidoDeUnPeriodo {
    const computo = computoDelPeriodo(
      { prestacion: datos.prestacion, inicio: datos.periodo, provisionado: 0 },
      entrada,
    );
    // Un cálculo en cero solo es un dato si el saldo inicial cerró el período: entonces vale lo que declaró pendiente.
    const sinDato = computo === null || (computo.calculado === 0 && computo.parametros['cerradoAlCorte'] !== true);
    return {
      corresponde: sinDato ? null : computo.calculado,
      yaPagado: computo?.yaPagado ?? 0,
      abierto: datos.abierto,
      finDelPeriodo: datos.finDelPeriodo,
    };
  }
}
