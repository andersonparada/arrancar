import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  estimarPersona,
  sinEstimar,
  totalesDelEstimado,
  type ReglaDeLaCuotaMinima,
} from '../../../dominio/declaraciones/cuota-minima.js';
import type {
  AjusteDePersona,
  BaseMinimaPorPeriodo,
  PeriodoAprobado,
  PersonaDelMes,
} from '../../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import {
  diasDe,
  faltanPlanillasDelMes,
  periodosAprobadosDe,
  periodosDelMes,
} from '../../../dominio/declaraciones/periodos-del-mes.js';
import { ultimoDiaDelMes } from '../../../dominio/periodos-de-planilla.js';
import type { MinimoDeLey } from '../../../dominio/salario-minimo.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type { ConsultasDeLaCuotaMinima, PoliticasDeLaCuotaMinima } from '../../puertos/puertos-de-la-cuota-minima.js';

/** El estimado de un mes: el detalle por persona y, si el mes está completo, lo que suma. */
export interface EstimadoDelMes {
  /** Falso si faltan planillas del mes: no se da el ajuste. */
  completo: boolean;
  /** Solo en la vista previa de un mes en curso: con las semanas aprobadas. */
  parcial: boolean;
  personas: AjusteDePersona[];
  ajusteCentavos: number | null;
  ajusteMaximoCentavos: number | null;
}

export interface PedidoDeEstimado {
  mes: string;
  /** El mes no ha terminado: se estima con lo aprobado hasta hoy. */
  parcial: boolean;
  /** Planillas del mes todavía en borrador o calculadas. */
  planillasSinAprobar: number;
}

interface DependenciasDelEstimador {
  consultas: ConsultasDeLaCuotaMinima;
  cifras: Pick<LectorDeCifras, 'parametro' | 'salarioMinimo' | 'circunscripcionDe'>;
  politicas: PoliticasDeLaCuotaMinima;
}

interface Comun {
  mes: string;
  base: BaseMinimaPorPeriodo;
  tasas: string[];
  aprobados: readonly PeriodoAprobado[];
  parcial: boolean;
}

/**
 * En el mes en curso, semana y catorcena cuentan las planillas aprobadas; mensual y quincenal salen solo con el mes
 * completo. `null` deja fuera a la persona.
 */
function periodosDelEstimado(persona: PersonaDelMes, { mes, parcial, aprobados }: Comun) {
  if (!parcial) return periodosDelMes(persona, mes);
  const hechos = periodosAprobadosDe(persona, aprobados, mes);
  const porSemanas = persona.periodicidad === 'semanal' || persona.periodicidad === 'catorcenal';
  if (hechos.length === 0) return null;
  return porSemanas || hechos.length === periodosDelMes(persona, mes).length ? hechos : null;
}

/**
 * Estima la cuota mínima del IGSS por persona y mes (PL-IGSS-MIN) con las cifras de la ley vigentes en cada fecha: el
 * mínimo de la actividad y la circunscripción del lugar de trabajo y las tasas del fin de mes. Es un estimado: manda la
 * cifra del portal. Se llama dentro de la unidad de trabajo.
 */
export class EstimadorDeLaCuotaMinima {
  constructor(private readonly dependencias: DependenciasDelEstimador) {}

  async estimar(operador: Operador, pedido: PedidoDeEstimado): Promise<EstimadoDelMes> {
    const { consultas, politicas } = this.dependencias;
    const { personas, periodos } = await consultas.delMes(pedido.mes);
    const completo =
      !pedido.parcial && pedido.planillasSinAprobar === 0 && !faltanPlanillasDelMes(personas, periodos, pedido.mes);
    const comun: Comun = {
      mes: pedido.mes,
      parcial: pedido.parcial,
      aprobados: periodos,
      base: await politicas.baseMinimaPorPeriodo(operador),
      tasas: await this.tasas(pedido.mes),
    };
    const estimadas = await this.estimarTodas(personas, comun);
    const sirve = completo || pedido.parcial;
    const detalle = sirve ? estimadas : estimadas.map(sinCifrasDelEstimado);
    return {
      completo,
      parcial: pedido.parcial,
      personas: detalle,
      ...(sirve ? totalesDelEstimado(detalle) : { ajusteCentavos: null, ajusteMaximoCentavos: null }),
    };
  }

  private async tasas(mes: string): Promise<string[]> {
    const fin = ultimoDiaDelMes(mes);
    const { cifras } = this.dependencias;
    const [laboral, patronal] = [
      await cifras.parametro('igss_laboral_pct', fin),
      await cifras.parametro('igss_patronal_pct', fin),
    ];
    return [laboral.valor, patronal.valor];
  }

  private async estimarTodas(personas: readonly PersonaDelMes[], comun: Comun): Promise<AjusteDePersona[]> {
    const estimadas: AjusteDePersona[] = [];
    for (const persona of personas) {
      const periodos = periodosDelEstimado(persona, comun);
      if (periodos) estimadas.push(await this.estimarUna(persona, comun, diasDe(periodos)));
    }
    return estimadas;
  }

  private async estimarUna(persona: PersonaDelMes, comun: Comun, diasDelPeriodo: string[]): Promise<AjusteDePersona> {
    const circunscripcion = await this.circunscripcionDe(persona, ultimoDiaDelMes(comun.mes));
    if (circunscripcion === null) return sinEstimar(persona, null);
    const regla: ReglaDeLaCuotaMinima = {
      mes: comun.mes,
      base: comun.base,
      parcial: comun.parcial,
      tasas: comun.tasas,
      circunscripcion,
      diasDelPeriodo,
      minimoDe: await this.minimos(persona, circunscripcion, [...diasDelPeriodo, ultimoDiaDelMes(comun.mes)]),
    };
    return estimarPersona(persona, regla);
  }

  private async circunscripcionDe({ departamentoCodigo }: PersonaDelMes, fecha: string): Promise<1 | 2 | null> {
    if (departamentoCodigo === null) return null;
    const fila = await this.dependencias.cifras.circunscripcionDe(departamentoCodigo, fecha);
    return fila ? fila.circunscripcion : null;
  }

  /** El mínimo de la actividad de la persona en cada fecha, en centavos. */
  private async minimos(
    { actividad }: PersonaDelMes,
    circunscripcion: 1 | 2,
    fechas: readonly string[],
  ): Promise<(fecha: string) => MinimoDeLey> {
    const porFecha = new Map<string, MinimoDeLey>();
    for (const fecha of new Set(fechas)) {
      const fila = await this.dependencias.cifras.salarioMinimo(actividad, circunscripcion, fecha);
      porFecha.set(fecha, { diario: aCentavos(fila.diario), mensual: aCentavos(fila.mensual) });
    }
    return (fecha) => porFecha.get(fecha)!;
  }
}

/** Con planillas pendientes se lista a las personas, pero sin cifras del estimado: saldría inflado. */
function sinCifrasDelEstimado(persona: AjusteDePersona): AjusteDePersona {
  return { ...persona, calculado: false, ajusteCentavos: 0, ajusteMaximoCentavos: 0, baseCentavos: 0 };
}
