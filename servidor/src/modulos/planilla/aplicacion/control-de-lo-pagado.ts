import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { yaPagadoDelPeriodo } from '../dominio/calculo/finiquito/aguinaldo-y-bono-14.js';
import { PagoYaRestadoPorOtraPlanilla, PrestacionPorRecalcular } from '../dominio/errores-de-prestacion.js';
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
  PrestacionesDeLaPlanilla,
} from './puertos/puertos-de-prestaciones-de-la-planilla.js';

export interface DependenciasDeControlDeLoPagado {
  prestaciones: Pick<
    PrestacionesDeLaPlanilla,
    'bloquearPersonas' | 'computos' | 'novedadesTomadas' | 'yaRestadosPorOtras'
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
 * Que un aguinaldo o un Bono 14 no se paguen dos veces (PL-20b): el candado de las personas, la nueva lectura de lo pagado
 * de su cadena de antigüedad al aprobar y el freno a anular un pago que otra planilla ya restó.
 */
export class ControlDeLoPagado {
  constructor(private readonly dependencias: DependenciasDeControlDeLoPagado) {}

  bloquearPersonas(planillaId: string): Promise<void> {
    return this.dependencias.prestaciones.bloquearPersonas(planillaId);
  }

  /**
   * Compara el `ya pagado` de cada cómputo con lo pagado hoy; nunca las líneas ni los totales, que pueden llevar un
   * ajuste a mano. @throws PrestacionPorRecalcular
   */
  async exigirAlDia(operador: Operador, planilla: PlanillaParaLeer): Promise<void> {
    const computos = await this.dependencias.prestaciones.computos(planilla.planillaId);
    if (computos.length === 0) return;
    const cambiados = await this.cambiados(operador, { planilla, computos });
    if (cambiados.length > 0) throw new PrestacionPorRecalcular(await this.nombresDe(cambiados));
  }

  /** @throws PagoYaRestadoPorOtraPlanilla */
  async exigirNadieLoResto(planillaId: string): Promise<void> {
    const restados = await this.dependencias.prestaciones.yaRestadosPorOtras(planillaId);
    if (restados.length === 0) return;
    const nombres = await this.dependencias.historial.nombres(restados.map(({ trabajadorId }) => trabajadorId));
    throw new PagoYaRestadoPorOtraPlanilla(
      restados.map((pago) => ({ ...pago, nombre: nombres.get(pago.trabajadorId) ?? 'una persona' })),
    );
  }

  /** Las personas cuyo cómputo ya no coincide (o cuya relación ya no entra en la planilla). */
  private async cambiados(
    operador: Operador,
    { planilla, computos }: { planilla: PlanillaParaLeer; computos: ComputoDePrestacion[] },
  ): Promise<string[]> {
    const releido = await this.releer(operador, { planilla, computos });
    const cambiados = new Set<string>();
    for (const computo of computos) {
      if (this.yaPagadoHoy(releido, computo) !== computo.yaPagado) cambiados.add(computo.trabajadorId);
    }
    return [...cambiados];
  }

  /** La misma lectura del cálculo: relaciones, historial y las novedades de monto a cuenta. */
  private async releer(
    operador: Operador,
    { planilla, computos }: { planilla: PlanillaParaLeer; computos: ComputoDePrestacion[] },
  ): Promise<Releido> {
    const { relaciones, historial, politicas, conceptos, cifras } = this.dependencias;
    const lista = await relaciones.leer(planilla);
    const ids = [...new Set(computos.map(({ trabajadorId }) => trabajadorId))];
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
    const relacion = releido.relaciones.get(computo.relacionId);
    const historial = releido.historiales.get(computo.trabajadorId);
    if (relacion === undefined || historial === undefined) return null;
    const propios = {
      historial,
      novedades: releido.novedades.get(computo.relacionId) ?? [],
      aCuentaDeOtras: releido.deOtras.get(computo.relacionId) ?? [],
    };
    const entrada = entradaDeLaRelacion(relacion, { contexto: releido.contexto, propios });
    return yaPagadoDelPeriodo({ prestacion: computo.prestacion, inicio: computo.periodo }, entrada);
  }

  private async nombresDe(trabajadorIds: string[]): Promise<string[]> {
    const nombres = await this.dependencias.historial.nombres(trabajadorIds);
    return trabajadorIds.map((id) => nombres.get(id) ?? 'una persona');
  }
}
