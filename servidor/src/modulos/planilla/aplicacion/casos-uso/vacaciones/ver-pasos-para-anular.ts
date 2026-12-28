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
  goces: Pick<ConsultasDeGoces, 'finiquitado' | 'ordinarias' | 'queSalto'>;
  planillas: PlanillasDelGoce;
  prestaciones: Pick<PrestacionesDeLaPlanilla, 'yaRestadosPorOtras'>;
}

const APROBADAS: PlanillaQueEstorba['estado'][] = ['aprobada', 'pagada'];

/** La planilla que no se alcanza a ver sale solo con su número. */
const sinVerla = (numero: number, estado: PlanillaQueEstorba['estado']): PlanillaQueEstorba => ({
  id: null,
  numero,
  anio: null,
  tipo: null,
  estado,
  conPagos: false,
});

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
      const suya = goce.planillaId ? await this.dependencias.planillas.porId(goce.planillaId) : null;
      const [finiquitado, aprobadas, calculadas] = [
        await this.dependencias.goces.finiquitado(goce.trabajadorId, goce.fecha),
        await this.aprobadasAntes(goce, suya),
        await this.calculadasSobre(goce),
      ];
      return { pasos: pasosParaAnular({ finiquitado, aprobadas, suya, calculadas }) };
    });
  }

  /** Las que restaron lo que paga la suya y la que no pagó los días del goce. */
  private async aprobadasAntes(goce: NovedadDto, suya: PlanillaQueEstorba | null): Promise<PlanillaQueEstorba[]> {
    const { prestaciones, goces } = this.dependencias;
    const restaron = suya?.id && suya.estado !== 'calculada' ? await prestaciones.yaRestadosPorOtras(suya.id) : [];
    const numeros = restaron.map(({ numero }) => numero);
    const saltada = goce.pagoDeVacaciones === 'con_su_sueldo' ? null : await goces.queSalto(goce.id);
    if (saltada !== null) numeros.push(saltada);
    return this.conNumero([...new Set(numeros)], goce.fecha, 'aprobada');
  }

  private async calculadasSobre(goce: NovedadDto): Promise<PlanillaQueEstorba[]> {
    if (goce.pagoDeVacaciones === 'con_su_sueldo') return [];
    const rango = { desde: goce.fecha, hasta: sumarDias(goce.fecha, Number(goce.cantidad) - 1) };
    const ordinarias = await this.dependencias.goces.ordinarias(goce.trabajadorId, rango);
    const numeros = ordinarias.filter((o) => o.cubre && o.estado === 'calculada').map(({ numero }) => numero);
    return this.conNumero(numeros, goce.fecha, 'calculada');
  }

  private async conNumero(numeros: number[], desde: string, estado: 'aprobada' | 'calculada') {
    const estados = estado === 'aprobada' ? APROBADAS : [estado];
    const halladas: PlanillaQueEstorba[] = [];
    for (const numero of numeros) {
      const hallada = await this.dependencias.planillas.porNumero(numero, desde, estados);
      halladas.push(hallada ?? sinVerla(numero, estado));
    }
    return halladas;
  }
}
