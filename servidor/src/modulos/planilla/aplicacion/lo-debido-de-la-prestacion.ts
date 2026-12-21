import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { computoDelPeriodo } from '../dominio/calculo/finiquito/aguinaldo-y-bono-14.js';
import { finDelPeriodoDeLaPrestacion } from '../dominio/calculo/finiquito/fechas.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { EntradaDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import type { PrestacionAnual } from '../dominio/periodo-de-prestacion.js';
import { entradaDeFiniquito, leerCifrasDeFiniquito, type RelacionParaElArmador } from './armador-de-finiquito.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { LectorDeHistorialDeFiniquito, PoliticasDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { LectorDeRelacionDeLaPersona } from './puertos/puertos-de-pagos-de-prestacion.js';

export interface DependenciasDeLoDebido {
  relaciones: LectorDeRelacionDeLaPersona;
  historial: Pick<LectorDeHistorialDeFiniquito, 'historial'>;
  politicas: PoliticasDeFiniquito;
  cifras: Pick<LectorDeCifras, 'parametro'>;
}

/** Lo que le corresponde a la persona de un período y lo que ya se le pagó (recibos, saldo inicial y finiquito), en centavos. */
export interface LoDebidoDeUnPeriodo {
  corresponde: number;
  yaPagado: number;
}

const SIN_HISTORIAL = { recibos: [], pagos: [], goces: [], provisiones: [] };

/**
 * Lo que le corresponde a una persona de un período de aguinaldo o Bono 14: el mismo cálculo del finiquito
 * (`computoDelPeriodo`), con el período completo (o hasta que terminó la relación). Sirve para avisar de un pago de más.
 */
export class LoDebidoDeLaPrestacion {
  constructor(private readonly dependencias: DependenciasDeLoDebido) {}

  /**
   * `null` si la persona no tenía relación en el período, no hay de dónde calcular lo que corresponde (sin recibos ni
   * salario) o falta una cifra de la ley: el aviso es solo una ayuda y nunca impide cargar el pago.
   */
  async ejecutar(
    operador: Operador,
    datos: { trabajadorId: string; prestacion: PrestacionAnual; periodo: string; planillaId: string },
  ): Promise<LoDebidoDeUnPeriodo | null> {
    const { trabajadorId, periodo } = datos;
    const fin = finDelPeriodoDeLaPrestacion(periodo);
    const relacion = await this.dependencias.relaciones.queCubre({ trabajadorId, desde: periodo, hasta: fin });
    if (relacion === null) return null;
    const fechaDeFin = relacion.fechaDeFin !== null && relacion.fechaDeFin < fin ? relacion.fechaDeFin : fin;
    try {
      return this.computar(await this.entrada(operador, { ...datos, relacion: { ...relacion, fechaDeFin } }), datos);
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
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
    datos: { prestacion: PrestacionAnual; periodo: string },
  ): LoDebidoDeUnPeriodo | null {
    const computo = computoDelPeriodo(
      { prestacion: datos.prestacion, inicio: datos.periodo, provisionado: 0 },
      entrada,
    );
    return computo === null || computo.calculado === 0
      ? null
      : { corresponde: computo.calculado, yaPagado: computo.yaPagado };
  }
}
