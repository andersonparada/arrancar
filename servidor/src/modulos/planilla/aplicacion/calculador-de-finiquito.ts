import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { fechasDeNovedades } from '../dominio/calculo/orden-de-descuentos.js';
import { FiniquitoDeshabilitado } from '../dominio/errores-de-finiquito.js';
import { avisosDeQuienQuedaFuera, exigirAlguienPorLiquidar, type FueraDelFiniquito } from './finiquito-sin-recibo.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import { leerCifrasDeFiniquito } from './armador-de-finiquito.js';
import type { Calculados } from './calculados.js';
import type { ContextoDeLiquidacion, DatosDeLaRelacion } from './liquidacion-de-la-relacion.js';
import {
  aCuentaDeOtras,
  esperanALaAnterior,
  liquidarEnOrden,
  motivosDe,
  propioDe,
  novedadesPorRelacion,
  type DatosPorRelacion,
} from './liquidacion-de-las-relaciones.js';
import {
  descontandoLoAnterior,
  sinSaldosQueSiguen,
  type ReciboAnterior,
} from '../dominio/calculo/finiquito/descuentos-ya-tomados.js';
import { porTurnos } from './relaciones-por-turnos.js';
import type { LectorDeConceptosDeCalculo, PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type {
  LectorDeHistorialDeFiniquito,
  LectorDeRelacionesPorLiquidar,
  PoliticasDeFiniquito,
  RelacionPorLiquidar,
} from './puertos/puertos-de-finiquito.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { ArmadorDeDescuentosDelFiniquito } from './armador-de-descuentos-del-finiquito.js';
import type { PoliticasDeDescuentosDelFiniquito } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { RepositorioDeDatosPatronales } from './puertos/repositorio-de-datos-patronales.js';
import { DATOS_PATRONALES_POR_OMISION, empresaDeCalculo } from '../dominio/datos-patronales.js';
import { recalcularCuotasDeFiniquito } from '../dominio/calculo/finiquito/cuotas-de-finiquito.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import type { ConceptoDeCalculo } from '../dominio/calculo/entrada.js';
import type { RecalculoDeDependientes } from '../dominio/ajuste-de-linea.js';

/** El recibo de finiquito que se vuelve a medir: su relación y los otros recibos de la persona en la planilla. */
export interface ReciboDelFiniquitoPorRecalcular {
  relacionId: string;
  calculadaEn: Date | null;
  anteriores: readonly ReciboAnterior[];
  /** Las relaciones de los recibos que van después de este. */
  posteriores: readonly string[];
}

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
  async calcular(
    operador: Operador,
    planilla: PlanillaParaLeer,
    vista: { verEmbargos: boolean } = { verEmbargos: false },
  ): Promise<Calculados> {
    const { relaciones, politicas, conceptos } = this.dependencias;
    const politica = await politicas.leer(operador);
    if (!politica.habilitado) throw new FiniquitoDeshabilitado();
    const lista = await relaciones.leer(planilla);
    if (lista.length !== (await relaciones.contarTodas(planilla))) throw new PlanillaFueraDeAlcance();
    if (lista.length === 0) throw new PlanillaSinRecibos();
    const { liquidables, sinRecibo } = await this.separarConAvisos(planilla, lista, vista);
    const catalogo = await conceptos.todos();
    const contexto = {
      politica,
      cifras: await leerCifrasDeFiniquito(this.dependencias.cifras, planilla.hasta),
      catalogo,
      cuotas: await this.cuotas(planilla.hasta),
    };
    const descuentos = await this.descuentos(operador, planilla, { relaciones: liquidables, catalogo });
    const propios = await this.propios(planilla, { todas: lista, liquidables, descuentos });
    return { recibos: liquidarEnOrden(liquidables, { contexto, propios }), sinRecibo };
  }

  /**
   * Lo que recalcula el ajuste de una línea de un finiquito: las cuotas del IGSS y los aportes sobre lo que quedó. Los
   * descuentos se leen con el corte del último cálculo (`calculadaEn`): lo que llegue después lo atrapa el candado de
   * aprobación y obliga a recalcular. Si la persona tiene dos recibos, cada uno ve lo que tomaron los anteriores.
   * @throws PlanillaSinRecibos si la relación ya no entra en la planilla.
   */
  async recalculoDeCuotas(
    operador: Operador,
    planilla: PlanillaParaLeer,
    recibo: ReciboDelFiniquitoPorRecalcular,
  ): Promise<RecalculoDeDependientes> {
    const { datos, siguientes } = await this.datosDelRecalculo(operador, planilla, recibo);
    return (lineas) => {
      const recalculo = recalcularCuotasDeFiniquito(datos, lineas);
      return { ...recalculo, avisosDeEmbargos: sinSaldosQueSiguen(recalculo.avisosDeEmbargos, siguientes) };
    };
  }

  /** Los datos de hoy del recibo, con lo que tomaron los anteriores, y los descuentos de los que van después. */
  private async datosDelRecalculo(
    operador: Operador,
    planilla: PlanillaParaLeer,
    { relacionId, calculadaEn, anteriores, posteriores }: ReciboDelFiniquitoPorRecalcular,
  ) {
    const lista = await this.dependencias.relaciones.leer(planilla);
    const relacion = lista.find((r) => r.relacionId === relacionId);
    if (relacion === undefined) throw new PlanillaSinRecibos();
    const delRecibo = lista.filter((r) => r.relacionId === relacionId || posteriores.includes(r.relacionId));
    const catalogo = await this.dependencias.conceptos.todos();
    const hoy = calculadaEn === null ? undefined : fechaLocalEn(calculadaEn, ZONA_HORARIA_POR_OMISION);
    const descuentos = await this.descuentos(operador, planilla, { relaciones: delRecibo, catalogo, hoy });
    const propios = descuentos.get(relacionId);
    const deMonto = await this.dependencias.relaciones.novedadesDeMonto(planilla, [relacion.trabajadorId]);
    const datos = {
      ...(await this.cuotas(planilla.hasta)),
      afiliadoIgss: relacion.afiliadoIgss,
      conceptos: catalogo,
      descuentos: propios && {
        ...descontandoLoAnterior(propios, anteriores),
        fechaDeNovedad: fechasDeNovedades(deMonto.get(relacion.trabajadorId) ?? []),
      },
    };
    return { datos, siguientes: posteriores.map((id) => descuentos.get(id)) };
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
      empresa: empresaDeCalculo(patronales),
      parametros: {
        igssLaboralPct: await valor('igss_laboral_pct'),
        igssPatronalPct: await valor('igss_patronal_pct'),
        irtraPct: await valor('irtra_pct'),
        intecapPct: await valor('intecap_pct'),
      },
    };
  }

  /** Lo propio de cada relación que se liquida: su historial, sus novedades de monto y sus descuentos. */
  private async propios(
    planilla: PlanillaParaLeer,
    datos: {
      todas: RelacionPorLiquidar[];
      liquidables: RelacionPorLiquidar[];
      descuentos: Awaited<ReturnType<ArmadorDeDescuentosDelFiniquito['armar']>>;
    },
  ): Promise<DatosPorRelacion> {
    const { todas, liquidables, descuentos } = datos;
    const { historial, relaciones } = this.dependencias;
    const ids = [...new Set(liquidables.map(({ trabajadorId }) => trabajadorId))];
    const novedades = novedadesPorRelacion(todas, await relaciones.novedadesDeMonto(planilla, ids));
    const deOtras = await aCuentaDeOtras(relaciones, novedades, liquidables);
    const propios = new Map<string, DatosDeLaRelacion>();
    for (const turno of porTurnos(liquidables)) {
      const leidos = await historial.historial(
        planilla.planillaId,
        turno.map(({ trabajadorId }) => trabajadorId),
        turno.map(({ relacionId }) => relacionId),
      );
      for (const relacion of turno)
        propios.set(relacion.relacionId, propioDe(relacion, { leidos, novedades, descuentos, deOtras }));
    }
    return propios;
  }

  private async separarConAvisos(
    planilla: PlanillaParaLeer,
    lista: RelacionPorLiquidar[],
    vista: { verEmbargos: boolean },
  ) {
    const { liquidables, fuera, esperan } = await this.separar(planilla, lista);
    const sinRecibo = [
      ...(await avisosDeQuienQuedaFuera(this.dependencias.historial, fuera, vista)),
      ...esperan.map(({ trabajadorId, codigo, fecha }) => ({ trabajadorId, codigo, fecha })),
    ];
    exigirAlguienPorLiquidar(liquidables, fuera, sinRecibo);
    return { liquidables, sinRecibo };
  }

  /** Quienes ya se pueden liquidar, quienes esperan por lo que falta aprobar y las relaciones que esperan a la anterior. */
  private async separar(planilla: PlanillaParaLeer, lista: RelacionPorLiquidar[]) {
    const esperan = esperanALaAnterior(lista);
    const liquidables: RelacionPorLiquidar[] = [];
    const fuera: FueraDelFiniquito = { pendientes: [], conReintegro: [] };
    for (const turno of porTurnos(lista)) {
      const personas = turno.map(({ trabajadorId, fechaDeFin }) => ({ trabajadorId, fechaDeFin }));
      const porPersona = await this.dependencias.historial.pendientes(planilla, personas);
      const debidos = await this.dependencias.historial.conReintegroPorPagar(personas);
      for (const relacion of turno) {
        const { relacionId, trabajadorId } = relacion;
        if (esperan.some((otra) => otra.relacionId === relacionId)) continue;
        const motivos = motivosDe(porPersona.get(trabajadorId));
        if (motivos.length > 0) fuera.pendientes.push({ trabajadorId, motivos });
        if (debidos.has(trabajadorId)) fuera.conReintegro.push(trabajadorId);
        if (motivos.length === 0 && !debidos.has(trabajadorId)) liquidables.push(relacion);
      }
    }
    liquidables.sort((a, b) => lista.indexOf(a) - lista.indexOf(b));
    return { liquidables, fuera, esperan };
  }
}
