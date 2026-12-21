import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  FiniquitoConSalariosPendientes,
  FiniquitoDeshabilitado,
  type MotivoDeSalariosPendientes,
} from '../dominio/errores-de-finiquito.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import { leerCifrasDeFiniquito } from './armador-de-finiquito.js';
import type { Calculados } from './calculados.js';
import { liquidarLaRelacion, type ContextoDeLiquidacion } from './liquidacion-de-la-relacion.js';
import type { LectorDeConceptosDeCalculo, PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type {
  LectorDeHistorialDeFiniquito,
  LectorDeRelacionesPorLiquidar,
  PendientesDeLaPersona,
  PoliticasDeFiniquito,
  RelacionPorLiquidar,
} from './puertos/puertos-de-finiquito.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { ArmadorDeDescuentosDelFiniquito } from './armador-de-descuentos-del-finiquito.js';
import type { PoliticasDeDescuentosDelFiniquito } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { RepositorioDeDatosPatronales } from './puertos/repositorio-de-datos-patronales.js';
import { DATOS_PATRONALES_POR_OMISION } from '../dominio/datos-patronales.js';
import { recalcularCuotasDeFiniquito } from '../dominio/calculo/finiquito/cuotas-de-finiquito.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import type { ConceptoDeCalculo } from '../dominio/calculo/entrada.js';
import type { RecalculoDeDependientes } from '../dominio/ajuste-de-linea.js';

export interface DependenciasDelCalculadorDeFiniquito {
  relaciones: LectorDeRelacionesPorLiquidar;
  historial: LectorDeHistorialDeFiniquito;
  conceptos: LectorDeConceptosDeCalculo;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  politicas: PoliticasDeFiniquito;
  datosPatronales: Pick<RepositorioDeDatosPatronales, 'obtener'>;
  /** Mide los descuentos programados de cada persona (PL-8f). */
  descuentos: ArmadorDeDescuentosDelFiniquito;
  politicasDeDescuentos: PoliticasDeDescuentosDelFiniquito;
  /** El día del cálculo: un embargo notificado hasta ese día se retiene en el finiquito. */
  reloj: Reloj;
}

/** Por qué una persona todavía no se puede liquidar; vacío si se puede. */
function motivosDe(pendientes: PendientesDeLaPersona | undefined): string[] {
  if (pendientes === undefined) return ['ordinaria_sin_aprobar'];
  return [
    ...(pendientes.novedades > 0 ? ['novedades_sin_aprobar'] : []),
    ...(pendientes.recibosSinAprobar > 0 ? ['recibos_sin_aprobar'] : []),
    ...(pendientes.ordinariaSinAprobar ? ['ordinaria_sin_aprobar'] : []),
  ];
}

/**
 * Calcula los recibos de una planilla de finiquito (§23.4): lee a quienes terminaron en el rango, deja fuera a quien aún
 * tiene salarios pendientes (se informan como «sin recibo»), arma el historial de cada quien y corre el cálculo puro.
 */
export class CalculadorDeFiniquito {
  constructor(private readonly dependencias: DependenciasDelCalculadorDeFiniquito) {}

  /**
   * @throws FiniquitoDeshabilitado si la empresa liquida fuera de Arrancar.
   * @throws PlanillaFueraDeAlcance si el usuario no ve a todos los que terminaron.
   * @throws PlanillaSinRecibos si nadie terminó en el rango.
   * @throws FiniquitoConSalariosPendientes si nadie se puede liquidar todavía.
   * @throws ParametroSinVigencia si falta una cifra de la ley.
   */
  async calcular(operador: Operador, planilla: PlanillaParaLeer): Promise<Calculados> {
    const { relaciones, politicas, conceptos } = this.dependencias;
    const politica = await politicas.leer(operador);
    if (!politica.habilitado) throw new FiniquitoDeshabilitado();
    const lista = await relaciones.leer(planilla);
    if (lista.length !== (await relaciones.contarTodas(planilla))) throw new PlanillaFueraDeAlcance();
    if (lista.length === 0) throw new PlanillaSinRecibos();
    const { liquidables, pendientes } = await this.separar(planilla, lista);
    if (liquidables.length === 0) throw new FiniquitoConSalariosPendientes(pendientes);
    const catalogo = await conceptos.todos();
    const contexto = {
      politica,
      cifras: await leerCifrasDeFiniquito(this.dependencias.cifras, planilla.hasta),
      catalogo,
      cuotas: await this.cuotas(planilla.hasta),
      descuentos: await this.descuentos(operador, planilla, { relaciones: liquidables, catalogo }),
    };
    const recibos = await this.liquidar(planilla, liquidables, contexto);
    return {
      recibos,
      sinRecibo: pendientes.map(({ trabajadorId }) => ({ trabajadorId, codigo: 'finiquito_con_salarios_pendientes' })),
    };
  }

  /**
   * Lo que recalcula el ajuste de una línea de un finiquito: las cuotas del IGSS y los aportes sobre lo que quedó. Los
   * descuentos se leen con el corte del último cálculo (`calculadaEn`): lo que llegue después lo atrapa el candado de
   * aprobación y obliga a recalcular.
   * @throws RecursoNoEncontrado si la persona ya no entra en la planilla.
   */
  async recalculoDeCuotas(
    operador: Operador,
    planilla: PlanillaParaLeer,
    persona: { trabajadorId: string; calculadaEn: Date | null },
  ): Promise<RecalculoDeDependientes> {
    const { trabajadorId } = persona;
    const relacion = (await this.dependencias.relaciones.leer(planilla)).find((r) => r.trabajadorId === trabajadorId);
    if (relacion === undefined) throw new PlanillaSinRecibos();
    const catalogo = await this.dependencias.conceptos.todos();
    const hoy = persona.calculadaEn === null ? undefined : fechaLocalEn(persona.calculadaEn, ZONA_HORARIA_POR_OMISION);
    const descuentos = await this.descuentos(operador, planilla, { relaciones: [relacion], catalogo, hoy });
    const datos = {
      ...(await this.cuotas(planilla.hasta)),
      afiliadoIgss: relacion.afiliadoIgss,
      conceptos: catalogo,
      descuentos: descuentos.get(trabajadorId),
    };
    return (lineas) => recalcularCuotasDeFiniquito(datos, lineas);
  }

  /** Los descuentos programados de cada persona, con la política de la empresa (PL-8f). */
  private async descuentos(
    operador: Operador,
    planilla: PlanillaParaLeer,
    datos: { relaciones: RelacionPorLiquidar[]; catalogo: ConceptoDeCalculo[]; hoy?: string | undefined },
  ) {
    const politica = await this.dependencias.politicasDeDescuentos.leer(operador);
    const hoy = datos.hoy ?? (await this.dependencias.reloj.hoy(operador));
    return this.dependencias.descuentos.armar(planilla, { ...datos, politica, hoy });
  }

  /** La empresa y los porcentajes del IGSS vigentes en la fecha de la planilla. */
  private async cuotas(fecha: string): Promise<ContextoDeLiquidacion['cuotas']> {
    const { cifras, datosPatronales } = this.dependencias;
    const valor = async (clave: Parameters<typeof cifras.parametro>[0]) => (await cifras.parametro(clave, fecha)).valor;
    const patronales = (await datosPatronales.obtener()) ?? DATOS_PATRONALES_POR_OMISION;
    return {
      empresa: { estadoDeInscripcion: patronales.estadoDeInscripcion, aplicaIntecap: patronales.aplicaIntecap },
      parametros: {
        igssLaboralPct: await valor('igss_laboral_pct'),
        igssPatronalPct: await valor('igss_patronal_pct'),
        irtraPct: await valor('irtra_pct'),
        intecapPct: await valor('intecap_pct'),
      },
    };
  }

  /** Lee el historial y las novedades de quienes se liquidan y arma el recibo de cada uno. */
  private async liquidar(
    planilla: PlanillaParaLeer,
    liquidables: RelacionPorLiquidar[],
    contexto: ContextoDeLiquidacion,
  ) {
    const ids = liquidables.map(({ trabajadorId }) => trabajadorId);
    const historiales = await this.dependencias.historial.historial(planilla.planillaId, ids);
    const novedades = await this.dependencias.relaciones.novedadesDeMonto(planilla, ids);
    return liquidables.map((relacion) =>
      liquidarLaRelacion(relacion, {
        contexto,
        propios: {
          historial: historiales.get(relacion.trabajadorId) ?? SIN_HISTORIAL,
          novedades: novedades.get(relacion.trabajadorId) ?? [],
        },
      }),
    );
  }

  /** Quienes ya se pueden liquidar y quienes esperan por lo que falta aprobar. */
  private async separar(planilla: PlanillaParaLeer, lista: RelacionPorLiquidar[]) {
    const porPersona = await this.dependencias.historial.pendientes(
      planilla,
      lista.map(({ trabajadorId, fechaDeFin }) => ({ trabajadorId, fechaDeFin })),
    );
    const liquidables: RelacionPorLiquidar[] = [];
    const pendientes: MotivoDeSalariosPendientes[] = [];
    for (const relacion of lista) {
      const motivos = motivosDe(porPersona.get(relacion.trabajadorId));
      if (motivos.length === 0) liquidables.push(relacion);
      else pendientes.push({ trabajadorId: relacion.trabajadorId, motivos });
    }
    return { liquidables, pendientes };
  }
}

const SIN_HISTORIAL = {
  recibos: [],
  pagos: [],
  goces: [],
  provisiones: [],
};
