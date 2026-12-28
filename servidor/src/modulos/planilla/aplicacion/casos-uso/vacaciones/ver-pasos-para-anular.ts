import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import {
  pasosParaAnular,
  type PasoParaAnular,
  type PlanillaQueEstorba,
} from '../../../dominio/vacaciones/pasos-para-anular.js';
import type { NovedadDto } from '../../dto/novedad.dto.js';
import type { PlanillasDelGoce } from '../../puertos/puertos-de-anulacion-de-goce.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { PrestacionesDeLaPlanilla } from '../../puertos/puertos-de-prestaciones-de-la-planilla.js';
import type { ConsultasDeGoces } from '../../puertos/puertos-de-vacaciones.js';

export interface DependenciasDeVerPasosParaAnular {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: Pick<ConsultasDeNovedades, 'obtener'>;
  goces: Pick<ConsultasDeGoces, 'finiquitos' | 'ordinarias' | 'queSaltaron'>;
  planillas: PlanillasDelGoce;
  prestaciones: Pick<PrestacionesDeLaPlanilla, 'yaRestadosPorOtras'>;
}

export class VerPasosParaAnularElGoce {
  constructor(private readonly dependencias: DependenciasDeVerPasosParaAnular) {}

  /**
   * Lo que hay que deshacer, en orden, antes de anular un goce; lista vacía si ya se puede. Solo consulta.
   * @throws RecursoNoEncontrado si no hay un goce vigente con ese id o el usuario no lo ve.
   */
  ejecutar(operador: Operador, novedadId: string): Promise<{ pasos: PasoParaAnular[] }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const goce = await this.dependencias.consultas.obtener(novedadId);
      if (goce.motivoDeAusencia !== 'vacaciones' || goce.estado !== 'vigente') {
        throw new RecursoNoEncontrado('Las vacaciones');
      }
      const { goces, planillas } = this.dependencias;
      const finiquitos = await planillas.citadas(await goces.finiquitos(goce.trabajadorId, goce.fecha));
      const [suya = null] = await planillas.citadas(goce.planillaId ? [goce.planillaId] : []);
      const aprobadas = await this.aprobadasAntes(goce, suya);
      const calculadas = await this.calculadasSobre(goce);
      return { pasos: pasosParaAnular({ finiquitos, aprobadas, suya, calculadas }) };
    });
  }

  /** Las que restaron lo que paga la suya y las que no pagaron los días del goce. */
  private async aprobadasAntes(goce: NovedadDto, suya: PlanillaQueEstorba | null): Promise<PlanillaQueEstorba[]> {
    const { prestaciones, goces, planillas } = this.dependencias;
    const tomo = goce.planillaId && suya && suya.estado !== 'calculada' ? goce.planillaId : null;
    const restaron = tomo ? await prestaciones.yaRestadosPorOtras(tomo) : [];
    const saltaron = goce.pagoDeVacaciones === 'con_su_sueldo' ? [] : await goces.queSaltaron(goce.id);
    const citadas = await planillas.citadas([
      ...new Set([...restaron, ...saltaron].map(({ planillaId }) => planillaId)),
    ]);
    return this.conSuComplementaria(citadas);
  }

  /** A quien no ve la planilla no le sale su id, así que tampoco se busca su complementaria: el servidor la nombra al anular. */
  private async conSuComplementaria(citadas: PlanillaQueEstorba[]): Promise<PlanillaQueEstorba[]> {
    const ids = citadas.flatMap(({ id }) => (id ? [id] : []));
    const pendientes = await this.dependencias.planillas.complementariasSinAprobar(ids);
    return citadas.map((planilla) => {
      const suya = planilla.id ? pendientes.get(planilla.id) : undefined;
      return suya ? { ...planilla, complementariaSinAprobar: suya } : planilla;
    });
  }

  private async calculadasSobre(goce: NovedadDto): Promise<PlanillaQueEstorba[]> {
    if (goce.pagoDeVacaciones === 'con_su_sueldo') return [];
    const rango = { desde: goce.fecha, hasta: sumarDias(goce.fecha, Number(goce.cantidad) - 1) };
    const ordinarias = await this.dependencias.goces.ordinarias(goce.trabajadorId, rango);
    const numeros = ordinarias.filter((o) => o.cubre && o.estado === 'calculada').map(({ numero }) => numero);
    return this.dependencias.planillas.calculadas(numeros, rango);
  }
}
