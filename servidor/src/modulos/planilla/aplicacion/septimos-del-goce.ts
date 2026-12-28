import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { PagoDeVacaciones } from '../dominio/datos-de-novedad.js';
import type { AvisoDelGoce } from '../dominio/vacaciones/avisos-del-goce.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { septimosPorCompletar, type SeptimoPorCompletar } from '../dominio/calculo/septimo-por-completar.js';
import type { Fraccion } from '../dominio/calculo/fraccion.js';
import type { ArmadorDeEntradas, PlanillaParaArmar } from './armador-de-entradas.js';
import { grupoExistente } from './casos-uso/planillas/dependencias-de-planillas.js';
import type { GocesDelCalculo } from './goces-del-calculo.js';
import type {
  LectorDeConceptosDeCalculo,
  LectorDePersonasDeCalculo,
  PersonaParaCalcular,
  PoliticasDeLaPlanilla,
} from './puertos/puertos-de-calculo.js';
import type { ConsultasDeOrdinariasDelGoce, OrdinariaAntesDelGoce } from './puertos/puertos-de-vacaciones.js';
import type { RepositorioGruposDePago } from './puertos/repositorio-grupos-de-pago.js';

export interface DependenciasDeLosSeptimosDelGoce {
  ordinarias: ConsultasDeOrdinariasDelGoce;
  grupos: RepositorioGruposDePago;
  conceptos: LectorDeConceptosDeCalculo;
  personas: Pick<LectorDePersonasDeCalculo, 'leerUna'>;
  armador: Pick<ArmadorDeEntradas, 'armar'>;
  politicas: PoliticasDeLaPlanilla;
  goces: Pick<GocesDelCalculo, 'de'>;
}

/** El goce cuyas semanas se revisan. */
export interface GoceDeLaSemana {
  trabajadorId: string;
  /** Sus días calendario, en orden. */
  fechas: readonly string[];
  /** El salario de cada día, si el goce aún no está registrado. */
  diarios?: ReadonlyMap<string, Fraccion>;
  /** Cuándo se registró: las ordinarias calculadas después ya lo sabían. */
  registradoEn: Date;
  /** La planilla que se calcula, cuyas líneas no cuentan como pagadas. */
  planillaId: string;
}

/** El aviso con la cifra de lo que falta del séptimo; solo se le dice a quien ve montos. */
export function avisoDelSeptimo(
  pago: Exclude<PagoDeVacaciones, 'con_su_sueldo'>,
  septimos: readonly SeptimoPorCompletar[],
): AvisoDelGoce[] {
  if (septimos.length === 0) return [];
  const total = septimos.reduce((suma, { linea }) => suma + linea.monto, 0);
  const codigo = pago === 'planilla' ? 'septimo_se_paga_en_vacaciones' : 'septimo_se_paga_en_complementaria';
  return [{ codigo, detalle: deCentavos(total) }];
}

/**
 * La persona sin lo que aún no ha pagado ninguna planilla: eso es de la ordinaria o la complementaria. Las faltas anotadas
 * se quedan: no pagan nada y, con «se pierde», quitan el séptimo que se completaría.
 */
const sinPendientes = (persona: PersonaParaCalcular): PersonaParaCalcular => ({
  ...persona,
  novedades: persona.novedades.filter(({ motivoDeAusencia }) => motivoDeAusencia === 'injustificada'),
  novedadesDeMonto: [],
});

/**
 * Lo que falta del séptimo de las semanas de un goce cuya ordinaria se aprobó sin saber de él (CT art. 126): el séptimo
 * completo menos todo lo ya pagado.
 */
export class SeptimosDelGoce {
  constructor(private readonly dependencias: DependenciasDeLosSeptimosDelGoce) {}

  async de(operador: Operador, goce: GoceDeLaSemana): Promise<SeptimoPorCompletar[]> {
    const rango = { desde: goce.fechas[0]!, hasta: goce.fechas.at(-1)! };
    const ordinarias = await this.dependencias.ordinarias.ordinariasAntesDelGoce(goce, rango);
    const porSemana = new Map<string, SeptimoPorCompletar>();
    for (const ordinaria of ordinarias) {
      for (const septimo of await this.deLaOrdinaria(operador, goce, ordinaria)) {
        porSemana.set(septimo.semanaDesde, septimo);
      }
    }
    return [...porSemana.values()];
  }

  private async deLaOrdinaria(
    operador: Operador,
    goce: GoceDeLaSemana,
    ordinaria: OrdinariaAntesDelGoce,
  ): Promise<SeptimoPorCompletar[]> {
    const planilla = await this.planillaDe(goce.planillaId, ordinaria);
    const conceptos = await this.dependencias.conceptos.todos();
    const leida = await this.dependencias.personas.leerUna(planilla, goce.trabajadorId, conceptos);
    if (!leida) return [];
    const persona = sinPendientes(leida);
    const { goces, politicas, armador } = this.dependencias;
    const dias = new Map((await goces.de(operador, planilla, [persona])).dias);
    dias.set(goce.trabajadorId, new Map([...(dias.get(goce.trabajadorId) ?? []), ...(goce.diarios ?? [])]));
    const datos = { personas: [persona], conceptos, ...(await politicas.paraCalcular(operador)), goces: dias };
    const [entrada] = await armador.armar(planilla, datos);
    return septimosPorCompletar(entrada!, goce.fechas);
  }

  /** Una complementaria de la ordinaria: así el motor resta todo lo ya pagado. */
  private async planillaDe(planillaId: string, ordinaria: OrdinariaAntesDelGoce): Promise<PlanillaParaArmar> {
    const { grupoDePagoId, desde, hasta, fechaDeDevengo } = ordinaria;
    const { periodicidad, fechaAncla } = (await grupoExistente(this.dependencias.grupos, grupoDePagoId)).instantanea();
    const periodo = { planillaId, grupoDePagoId, desde, hasta };
    return { ...periodo, tipo: 'complementaria', fechaDeDevengo, periodicidad, fechaAncla };
  }
}
