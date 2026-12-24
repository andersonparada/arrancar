import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  planGuardado,
  loPagadoAparte,
  type PersonaPorEstimar,
} from '../../../dominio/dias-de-cuadrilla/plan-guardado.js';
import type { AsistenciaPorCompletar } from '../../puertos/puertos-de-atencion.js';
import type { ConsultasDeDias, CondicionDelDia } from '../../puertos/puertos-de-dias.js';
import type { EstimadoGuardado, EstimadosGuardados } from '../../puertos/puertos-del-estimado.js';
import { estimarElDia, type DependenciasDelEstimado } from './estimar-el-dia.js';
import { personaGuardada } from './persona-guardada.js';

export interface DependenciasDeRecalculo extends DependenciasDelEstimado {
  estimados: EstimadosGuardados;
  consultas: Pick<ConsultasDeDias, 'condiciones' | 'conceptosDelDia'>;
}

interface Leido {
  condiciones: Map<string, Map<string, CondicionDelDia>>;
  conceptos: { jornal: string; horasExtra: string };
}

function agrupadas<T>(lista: T[], llave: (uno: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const uno of lista) grupos.set(llave(uno), [...(grupos.get(llave(uno)) ?? []), uno]);
  return grupos;
}

function porEstimar(
  asistencia: AsistenciaPorCompletar,
  condicion: CondicionDelDia,
  conceptoDelJornal: string,
): PersonaPorEstimar {
  const { horasExtra, enDescanso, revisiones } = asistencia;
  const conceptoPropio = condicion.conceptoPorDiaId ?? conceptoDelJornal;
  const guardada = personaGuardada(asistencia, condicion);
  return { ...guardada, horasExtra, enDescanso, revisiones, conceptoDelJornal: conceptoPropio };
}

/**
 * Vuelve a poner el costo estimado de las personas a las que se les cambió lo que se les paga por un día ya guardado, con
 * la misma función que usan guardar y corregir. Corre dentro de la transacción de quien lo cambió, y lee y escribe por
 * conjuntos: nunca una consulta por persona.
 */
export class RecalcularEstimados {
  constructor(private readonly dependencias: DependenciasDeRecalculo) {}

  async ejecutar(operador: Operador, asistenciaIds: string[]): Promise<void> {
    if (asistenciaIds.length === 0) return;
    const asistencias = await this.dependencias.estimados.asistencias(asistenciaIds);
    const leido = await this.leer(asistencias);
    const filas: EstimadoGuardado[] = [];
    for (const delDia of agrupadas(asistencias, ({ diaId }) => diaId).values()) {
      filas.push(...(await this.delDia(operador, delDia, leido)));
    }
    await this.dependencias.estimados.escribir(filas);
  }

  private async leer(asistencias: AsistenciaPorCompletar[]): Promise<Leido> {
    const { consultas } = this.dependencias;
    const condiciones: Leido['condiciones'] = new Map();
    for (const [fecha, suyas] of agrupadas(asistencias, (a) => a.fecha)) {
      const ids = [...new Set(suyas.map(({ trabajadorId }) => trabajadorId))];
      condiciones.set(fecha, await consultas.condiciones(ids, fecha));
    }
    return { condiciones, conceptos: await consultas.conceptosDelDia() };
  }

  private async delDia(
    operador: Operador,
    asistencias: AsistenciaPorCompletar[],
    { condiciones, conceptos }: Leido,
  ): Promise<EstimadoGuardado[]> {
    const { fecha } = asistencias[0]!;
    const suyas = condiciones.get(fecha)!;
    const armadas = asistencias.flatMap((asistencia) => {
      const condicion = suyas.get(asistencia.trabajadorId);
      if (!condicion) return [];
      const guardada = porEstimar(asistencia, condicion, conceptos.jornal);
      return [{ asistencia, guardada, plan: planGuardado(guardada, conceptos) }];
    });
    const formas = new Map(asistencias.flatMap((a) => a.renglones.map((r) => [r.formaDeLaborId, r] as const)));
    const planes = armadas.map(({ plan }) => plan);
    const estimados = await estimarElDia(this.dependencias, operador, { fecha, planes, condiciones: suyas, formas });
    return armadas.flatMap(({ asistencia, guardada, plan }) => {
      const aparte = loPagadoAparte(plan, guardada.revisiones);
      return asistencia.renglones.map(({ id }, i) => ({
        id,
        ...estimados.get(asistencia.trabajadorId)![i]!,
        aparte: aparte[i] || null,
      }));
    });
  }
}
