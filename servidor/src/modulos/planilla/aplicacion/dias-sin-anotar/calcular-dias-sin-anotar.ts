import { anioDe } from '../../../core/calendario/dominio/fecha-iso.js';
import { asuetosDelDiaDeLaPersona } from '../../dominio/asuetos-por-fiesta-local.js';
import type { AsuetoDePlanilla } from '../../dominio/asuetos-de-planilla.js';
import {
  diasSinAnotar,
  type LoAnotado,
  type PeriodoPorRevisar,
} from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.js';
import { SIN_DIAS_PENDIENTES, type DiasSinAnotar } from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.tipos.js';
import { sumarDias } from '../../dominio/periodos-de-planilla.js';
import type { CalendarioLaboralDePlanilla } from '../calendario-laboral-de-planilla.js';
import type { LectorDeFiestas } from '../puertos/puertos-de-calculo.js';
import type { ConsultasDeDiasSinAnotar } from '../puertos/puertos-de-dias-sin-anotar.js';

/** Con estas semanas atrás se sabe quién es de cada cuadrilla. */
const DIAS_PARA_SABER_LA_CUADRILLA = 35;

export interface RevisionPedida {
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  hoy: string;
  semanasDeFinDeSemana: number;
}

export interface DependenciasDeDiasSinAnotar {
  lecturas: ConsultasDeDiasSinAnotar;
  calendario: Pick<CalendarioLaboralDePlanilla, 'asuetosDelAnio'>;
  fiestas: LectorDeFiestas;
}

export class CalcularDiasSinAnotar {
  constructor(private readonly dependencias: DependenciasDeDiasSinAnotar) {}

  /** Se consulta al momento; corre dentro de la unidad de trabajo de quien pregunta. */
  async ejecutar({ hoy, semanasDeFinDeSemana, ...pedida }: RevisionPedida): Promise<DiasSinAnotar> {
    const hasta = pedida.hasta < hoy ? pedida.hasta : hoy;
    if (hasta < pedida.desde) return SIN_DIAS_PENDIENTES;
    const atras = sumarDias(pedida.desde, -Math.max(DIAS_PARA_SABER_LA_CUADRILLA, semanasDeFinDeSemana * 7));
    const anotado = await this.dependencias.lecturas.anotado({ ...pedida, hasta, atras });
    if (anotado.cuadrillas.length === 0) return SIN_DIAS_PENDIENTES;
    const periodo = { desde: pedida.desde, hasta };
    const asuetosDe = await this.asuetos(anotado, periodo);
    return diasSinAnotar(anotado, { ...periodo, semanasDeFinDeSemana, asuetosDe });
  }

  /** Los asuetos de ley, las fiestas locales y los de la empresa, leídos una sola vez. */
  private async asuetos(
    { tramos }: LoAnotado,
    periodo: { desde: string; hasta: string },
  ): Promise<PeriodoPorRevisar['asuetosDe']> {
    const { calendario, fiestas, lecturas } = this.dependencias;
    const localidades = [...new Set(tramos.map(({ localidadId }) => localidadId))];
    const deLey: AsuetoDePlanilla[] = [];
    for (const anio of new Set([anioDe(periodo.desde), anioDe(periodo.hasta)])) {
      deLey.push(...(await calendario.asuetosDelAnio(anio)));
    }
    const locales = await fiestas.activasDe(localidades);
    const propios = await lecturas.asuetosDeLaEmpresa(localidades);
    return ({ localidadId, esMadre }) =>
      asuetosDelDiaDeLaPersona(deLey, {
        fiestas: locales.filter((f) => f.localidadId === localidadId),
        deLaEmpresa: propios.filter((a) => a.localidadId === null || a.localidadId === localidadId),
        periodo,
        esMadre,
      });
  }
}
