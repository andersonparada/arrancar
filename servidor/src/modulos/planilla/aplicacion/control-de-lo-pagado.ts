import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { yaPagadoDelPeriodo } from '../dominio/calculo/finiquito/aguinaldo-y-bono-14.js';
import { huellaDeGoces } from '../dominio/calculo/finiquito/huella-de-goces.js';
import {
  PagoYaRestadoPorOtraPlanilla,
  SeptimoCompletadoEnComplementaria,
  PrestacionPorRecalcular,
  SeptimoPorRecalcular,
  SeptimoYaRestado,
  VacacionesPorRecalcular,
} from '../dominio/errores-de-prestacion.js';
import type { AvisoDePago } from '../dominio/pagos/avisos-de-pago.js';
import { leerCifrasDeFiniquito } from './armador-de-finiquito.js';
import { entradaDeLaRelacion } from './liquidacion-de-la-relacion.js';
import { aCuentaDeOtras, novedadesPorRelacion } from './liquidacion-de-las-relaciones.js';
import type { LectorDeConceptosDeCalculo } from './puertos/puertos-de-calculo.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type {
  HistorialDeLaPersona,
  LectorDeHistorialDeFiniquito,
  LectorDeRelacionesPorLiquidar,
  NovedadDeFiniquito,
  PoliticasDeFiniquito,
  RelacionPorLiquidar,
} from './puertos/puertos-de-finiquito.js';
import type {
  ComputoDePrestacion,
  GocesRestados,
  PrestacionesDeLaPlanilla,
} from './puertos/puertos-de-prestaciones-de-la-planilla.js';

export interface DependenciasDeControlDeLoPagado {
  prestaciones: Pick<
    PrestacionesDeLaPlanilla,
    | 'bloquearPersonas'
    | 'computos'
    | 'gocesRestados'
    | 'novedadesTomadas'
    | 'yaRestadosPorOtras'
    | 'septimoCambiado'
    | 'planillaQueRestoElSeptimo'
    | 'complementariaQueCompletoElSeptimo'
    | 'septimoCompletadoEnVacaciones'
  >;
  relaciones: Pick<LectorDeRelacionesPorLiquidar, 'leer' | 'novedadesDeMonto' | 'recibenLoPosterior'>;
  conceptos: Pick<LectorDeConceptosDeCalculo, 'todos'>;
  historial: Pick<LectorDeHistorialDeFiniquito, 'historial' | 'nombres'>;
  politicas: PoliticasDeFiniquito;
  cifras: Pick<LectorDeCifras, 'parametro'>;
}

/** Lo que se vuelve a leer para comparar los cómputos de una planilla. */
interface Releido {
  relaciones: Map<string, RelacionPorLiquidar>;
  historiales: Map<string, HistorialDeLaPersona>;
  novedades: Map<string, NovedadDeFiniquito[]>;
  deOtras: Map<string, NovedadDeFiniquito[]>;
  contexto: Parameters<typeof entradaDeLaRelacion>[1]['contexto'];
}

/**
 * Que un aguinaldo o un Bono 14 no se paguen dos veces (PL-20b), ni unas vacaciones ya gozadas: el candado de las
 * personas, la nueva lectura de lo pagado y gozado de su cadena de antigüedad al aprobar y el freno a anular un pago que otra planilla ya restó.
 */
export class ControlDeLoPagado {
  constructor(private readonly dependencias: DependenciasDeControlDeLoPagado) {}

  bloquearPersonas(planillaId: string): Promise<void> {
    return this.dependencias.prestaciones.bloquearPersonas(planillaId);
  }

  /**
   * Compara el `ya pagado` de cada cómputo con lo pagado hoy, y los goces que restó el de vacaciones con los de hoy;
   * nunca las líneas ni los totales, que pueden llevar un ajuste a mano. Antes, que lo pagado del séptimo siga igual.
   * @throws SeptimoPorRecalcular, PrestacionPorRecalcular o VacacionesPorRecalcular
   */
  async exigirAlDia(operador: Operador, planilla: PlanillaParaLeer): Promise<void> {
    const { prestaciones } = this.dependencias;
    if (await prestaciones.septimoCambiado(planilla.planillaId)) throw new SeptimoPorRecalcular();
    const computos = await prestaciones.computos(planilla.planillaId);
    const restados = await prestaciones.gocesRestados(planilla.planillaId);
    const ids = [...new Set([...computos, ...restados].map(({ trabajadorId }) => trabajadorId))];
    if (ids.length === 0) return;
    const releido = await this.releer(operador, { planilla, ids });
    const pagados = computos.filter((computo) => this.yaPagadoHoy(releido, computo) !== computo.yaPagado);
    if (pagados.length > 0) throw new PrestacionPorRecalcular(await this.nombresDe(pagados));
    const gozados = restados.filter((restado) => this.gocesDeHoy(releido, restado) !== restado.huella);
    if (gozados.length > 0) throw new VacacionesPorRecalcular(await this.nombresDe(gozados));
  }

  /** Lo más que se puede pagar de la prestación a una relación en la planilla: lo calculado menos lo ya pagado. */
  async topeDeLaPrestacion(planillaId: string, relacionId: string): Promise<number> {
    const computos = await this.dependencias.prestaciones.computos(planillaId);
    return computos
      .filter((computo) => computo.relacionId === relacionId)
      .reduce((suma, { calculado, yaPagado }) => suma + Math.max(calculado - yaPagado, 0), 0);
  }

  /** Anular una ordinaria cuyo séptimo completó una planilla de vacaciones solo avisa: al rehacerla se completa. */
  async avisosAlAnular(planillaId: string): Promise<AvisoDePago[]> {
    if (!(await this.dependencias.prestaciones.septimoCompletadoEnVacaciones(planillaId))) return [];
    const detalle =
      'Una planilla de vacaciones completó el séptimo de una semana de esta: al rehacerla se le resta lo que ya pagó';
    return [{ codigo: 'septimo_pagado_en_vacaciones', detalle }];
  }

  /** @throws SeptimoYaRestado, SeptimoCompletadoEnComplementaria o PagoYaRestadoPorOtraPlanilla */
  async exigirNadieLoResto(planillaId: string): Promise<void> {
    const conElSeptimo = await this.dependencias.prestaciones.planillaQueRestoElSeptimo(planillaId);
    if (conElSeptimo !== null) throw new SeptimoYaRestado(conElSeptimo);
    await this.exigirSinSeptimoEnComplementaria(planillaId);
    const restados = await this.dependencias.prestaciones.yaRestadosPorOtras(planillaId);
    if (restados.length === 0) return;
    const nombres = await this.dependencias.historial.nombres(restados.map(({ trabajadorId }) => trabajadorId));
    throw new PagoYaRestadoPorOtraPlanilla(
      restados.map((pago) => ({ ...pago, nombre: nombres.get(pago.trabajadorId) ?? 'una persona' })),
    );
  }

  /** La ordinaria rehecha paga entero el séptimo: no resta lo que su complementaria completó. */
  private async exigirSinSeptimoEnComplementaria(planillaId: string): Promise<void> {
    const numero = await this.dependencias.prestaciones.complementariaQueCompletoElSeptimo(planillaId);
    if (numero !== null) throw new SeptimoCompletadoEnComplementaria(numero);
  }

  /** La misma lectura del cálculo: relaciones, historial y las novedades de monto a cuenta. */
  private async releer(
    operador: Operador,
    { planilla, ids }: { planilla: PlanillaParaLeer; ids: string[] },
  ): Promise<Releido> {
    const { relaciones, historial, politicas, conceptos, cifras } = this.dependencias;
    const lista = await relaciones.leer(planilla);
    const novedades = await this.novedadesACuenta(planilla, { lista, ids });
    return {
      relaciones: new Map(lista.map((relacion) => [relacion.relacionId, relacion])),
      historiales: await historial.historial(planilla.planillaId, ids),
      novedades,
      // Solo hay novedades tomadas donde hubo recibo: la lista entera no suma las de quien quedó fuera.
      deOtras: await aCuentaDeOtras(relaciones, novedades, lista),
      contexto: {
        politica: await politicas.leer(operador),
        catalogo: await conceptos.todos(),
        cifras: await leerCifrasDeFiniquito(cifras, planilla.hasta),
      },
    };
  }

  /**
   * Solo las novedades que la planilla tomó: una que quedó libre después (se anuló la planilla que la pagó) no está en el
   * recibo y no puede seguir restando.
   */
  private async novedadesACuenta(
    planilla: PlanillaParaLeer,
    { lista, ids }: { lista: RelacionPorLiquidar[]; ids: string[] },
  ): Promise<Map<string, NovedadDeFiniquito[]>> {
    const { relaciones, prestaciones } = this.dependencias;
    const tomadas = await prestaciones.novedadesTomadas(planilla.planillaId);
    const porPersona = await relaciones.novedadesDeMonto(planilla, ids);
    const propias = [...porPersona].map(([id, todas]) => [id, todas.filter((n) => tomadas.has(n.id))] as const);
    return novedadesPorRelacion(lista, new Map(propias));
  }

  private yaPagadoHoy(releido: Releido, computo: ComputoDePrestacion): number | null {
    const entrada = entradaDeHoy(releido, computo);
    return entrada && yaPagadoDelPeriodo({ prestacion: computo.prestacion, inicio: computo.periodo }, entrada);
  }

  private gocesDeHoy(releido: Releido, restado: GocesRestados): string | null {
    const entrada = entradaDeHoy(releido, restado);
    return entrada && huellaDeGoces(entrada);
  }

  private async nombresDe(personas: readonly { trabajadorId: string }[]): Promise<string[]> {
    const ids = [...new Set(personas.map(({ trabajadorId }) => trabajadorId))];
    const nombres = await this.dependencias.historial.nombres(ids);
    return ids.map((id) => nombres.get(id) ?? 'una persona');
  }
}

/** La entrada del cálculo de una relación con lo releído; `null` si ya no entra en la planilla. */
function entradaDeHoy(releido: Releido, { relacionId, trabajadorId }: { relacionId: string; trabajadorId: string }) {
  const relacion = releido.relaciones.get(relacionId);
  const historial = releido.historiales.get(trabajadorId);
  if (relacion === undefined || historial === undefined) return null;
  const propios = {
    historial,
    novedades: releido.novedades.get(relacionId) ?? [],
    aCuentaDeOtras: releido.deOtras.get(relacionId) ?? [],
  };
  return entradaDeLaRelacion(relacion, { contexto: releido.contexto, propios });
}
