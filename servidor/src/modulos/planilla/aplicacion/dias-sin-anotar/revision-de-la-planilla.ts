import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../core/compartido/aplicacion/reloj.js';
import { SIN_DIAS_PENDIENTES, type DiasSinAnotar } from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.tipos.js';
import type { PropiedadesDePlanilla } from '../../dominio/planilla.js';
import type { LaboresEnCultivos } from '../puertos/labores-en-cultivos.js';
import type { ConsultasDeDiasSinAnotar } from '../puertos/puertos-de-dias-sin-anotar.js';
import type { CalcularDiasSinAnotar } from './calcular-dias-sin-anotar.js';

export interface DependenciasDeLaRevision {
  calcular: CalcularDiasSinAnotar;
  lecturas: ConsultasDeDiasSinAnotar;
  cultivos: Pick<LaboresEnCultivos, 'activo' | 'enlaces'>;
  reloj: Reloj;
}

/** Lo de los días que se avisa de una planilla, consultado al momento. Corre dentro de la unidad de trabajo. */
export class RevisionDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDeLaRevision) {}

  /** Solo la planilla ordinaria paga días: las demás no se revisan. */
  async diasSinAnotar(
    operador: Operador,
    { tipo, grupoDePagoId, desde, hasta }: Readonly<PropiedadesDePlanilla>,
    semanasDeFinDeSemana: number,
  ): Promise<DiasSinAnotar> {
    if (tipo !== 'ordinaria') return SIN_DIAS_PENDIENTES;
    const hoy = await this.dependencias.reloj.hoy(operador);
    return this.dependencias.calcular.ejecutar({ grupoDePagoId, desde, hasta, hoy, semanasDeFinDeSemana });
  }

  /** Las labores anotadas que no van a ninguna siembra porque nadie dijo en qué se trabaja. */
  async laboresSinDestino(
    operador: Operador,
    { grupoDePagoId, desde, hasta }: Readonly<PropiedadesDePlanilla>,
  ): Promise<string[]> {
    const { cultivos, lecturas } = this.dependencias;
    if (!(await cultivos.activo(operador))) return [];
    const { seDice, enlazados } = await cultivos.enlaces(operador);
    if (!seDice) return [];
    const enlazadas = new Set(enlazados.map(({ laborId }) => laborId));
    const sinDestino = await lecturas.laboresSinDestino({ grupoDePagoId, desde, hasta });
    return sinDestino.filter(({ id }) => !enlazadas.has(id)).map(({ nombre }) => nombre);
  }
}
