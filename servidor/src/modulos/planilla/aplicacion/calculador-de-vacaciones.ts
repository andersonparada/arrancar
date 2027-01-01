import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { EntradaDeCalculo } from '../dominio/calculo/entrada.js';
import type { SeptimoPorCompletar } from '../dominio/calculo/septimo-por-completar.js';
import { recalcularDependientes } from '../dominio/calculo/recalculo.js';
import {
  calcularReciboDeVacaciones,
  entradaDelReciboDeVacaciones,
  type GoceAPagar,
} from '../dominio/calculo/recibo-de-vacaciones.js';
import type { RecalculoDeDependientes } from '../dominio/ajuste-de-linea.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import { avisosDeLaFicha } from '../dominio/totales-de-planilla.js';
import { bonificacionDeLosMeses } from './bonificacion-de-los-meses.js';
import type { SeptimosDelGoce } from './septimos-del-goce.js';
import type { MedidorDeComplementos } from './medidor-de-complementos.js';
import type { ArmadorDeEntradas } from './armador-de-entradas.js';
import type { Calculados, ReciboDeLaPersona } from './calculados.js';
import { grupoExistente } from './casos-uso/planillas/dependencias-de-planillas.js';
import { fechasDe } from './goces-del-calculo.js';
import {
  comoTramo,
  complementoDe,
  mesDelSeptimo,
  mesesDe,
  porPagarConCandado,
  sinAsignados,
  soloEmbargos,
} from './piezas-del-recibo-de-vacaciones.js';
import { avisosDelDiario } from './pago-del-goce.js';
import type {
  LectorDeAcumulados,
  LectorDeConceptosDeCalculo,
  LectorDePersonasDeCalculo,
  PersonaParaCalcular,
  PlanillaParaLeer,
  PoliticasDeLaPlanilla,
} from './puertos/puertos-de-calculo.js';
import type { ConsultasDeGocesDelCalculo, GocePorPagar } from './puertos/puertos-de-vacaciones.js';
import type { RepositorioGruposDePago } from './puertos/repositorio-grupos-de-pago.js';
import type { ValoradorDelGoce } from './valorador-del-goce.js';

export interface DependenciasDelCalculadorDeVacaciones {
  goces: ConsultasDeGocesDelCalculo;
  valorador: Pick<ValoradorDelGoce, 'condicion' | 'datos' | 'diario'>;
  grupos: RepositorioGruposDePago;
  conceptos: LectorDeConceptosDeCalculo;
  personas: LectorDePersonasDeCalculo;
  armador: ArmadorDeEntradas;
  politicas: PoliticasDeLaPlanilla;
  acumulados: LectorDeAcumulados;
  septimos: Pick<SeptimosDelGoce, 'de'>;
  /** Lo que falta a un goce «con su sueldo» (PL-COM-e). */
  medidor: Pick<MedidorDeComplementos, 'medir'>;
}

/** La planilla que se calcula y sus datos de creación. */
export interface PlanillaDeVacaciones {
  paraLeer: PlanillaParaLeer;
  propiedades: Readonly<PropiedadesDePlanilla>;
}

/** Un goce con lo leído para calcular su recibo. */
interface GocePorCalcular {
  persona: PersonaParaCalcular;
  entrada: EntradaDeCalculo;
}

/** Calcula la planilla de vacaciones: un recibo por goce, con el período de sus días. */
export class CalculadorDeVacaciones {
  constructor(private readonly dependencias: DependenciasDelCalculadorDeVacaciones) {}

  /** @throws PlanillaFueraDeAlcance o PlanillaSinRecibos. */
  async calcular(
    operador: Operador,
    paraLeer: PlanillaParaLeer,
    propiedades: Readonly<PropiedadesDePlanilla>,
  ): Promise<Calculados> {
    const { goces } = this.dependencias;
    const planilla = { paraLeer, propiedades };
    const lista = await porPagarConCandado(goces, paraLeer);
    if (lista.length !== (await goces.contarPorPagar(planilla.paraLeer))) throw new PlanillaFueraDeAlcance();
    if (lista.length === 0) throw new PlanillaSinRecibos();
    const recibos: ReciboDeLaPersona[] = [];
    for (const registrado of lista) {
      const recibo = await this.reciboDe(operador, { planilla, registrado, previos: recibos });
      if (recibo) recibos.push(recibo);
    }
    // Los goces «con su sueldo» sin complemento no dan recibo y quedan libres.
    if (recibos.length === 0) throw new PlanillaSinRecibos();
    return { recibos, sinRecibo: [] };
  }

  private async reciboDe(
    operador: Operador,
    datos: { planilla: PlanillaDeVacaciones; registrado: GocePorPagar; previos: readonly ReciboDeLaPersona[] },
  ): Promise<ReciboDeLaPersona | null> {
    const { planilla, registrado } = datos;
    const { persona, entrada } = await this.preparar(operador, { planilla, registrado });
    const recibo =
      registrado.pago === 'con_su_sueldo'
        ? await complementoDe(this.dependencias.medidor, { operador, planilla, registrado, entrada })
        : calcularReciboDeVacaciones(entrada, await this.aPagar(operador, await this.conSusSeptimos(operador, datos)));
    if (!recibo) return null;
    const avisos = [...recibo.avisos, ...avisosDeLaFicha(persona, entrada.periodicidad)];
    const periodo = { desde: registrado.primerDia, hasta: registrado.ultimoDia };
    return { persona, recibo: { ...recibo, avisos }, periodo, novedadIds: [registrado.novedadId] };
  }

  private async conSusSeptimos(
    operador: Operador,
    datos: { planilla: PlanillaDeVacaciones; registrado: GocePorPagar; previos: readonly ReciboDeLaPersona[] },
  ) {
    const { planilla, registrado, previos } = datos;
    const septimos = await this.septimosDe(operador, { planilla: planilla.paraLeer, registrado, previos });
    return { ...datos, septimos };
  }

  /** Lo que recalcula el recibo de un goce después de ajustar una línea. @throws PlanillaSinRecibos */
  async recalculoDe(
    operador: Operador,
    planilla: PlanillaDeVacaciones,
    recibo: { trabajadorId: string; periodoDesde: string },
  ): Promise<RecalculoDeDependientes> {
    const registrado = (await this.dependencias.goces.porPagar(planilla.paraLeer)).find(
      (goce) => goce.trabajadorId === recibo.trabajadorId && goce.primerDia === recibo.periodoDesde,
    );
    if (!registrado) throw new PlanillaSinRecibos();
    const { entrada } = await this.preparar(operador, { planilla, registrado });
    // El mínimo ya se aplicó día por día en el salario diario.
    return (lineas) => ({ ...recalcularDependientes(entrada, lineas), bajoElMinimo: false });
  }

  private async preparar(
    operador: Operador,
    datos: { planilla: PlanillaDeVacaciones; registrado: GocePorPagar },
  ): Promise<GocePorCalcular> {
    const { planilla, registrado } = datos;
    const suya = { ...planilla.paraLeer, desde: registrado.primerDia, hasta: registrado.ultimoDia };
    const conceptos = await this.dependencias.conceptos.todos();
    const leida = (await this.dependencias.personas.leer(suya, conceptos)).find(
      ({ trabajadorId }) => trabajadorId === registrado.trabajadorId,
    );
    if (!leida) throw new PlanillaFueraDeAlcance();
    const persona = sinAsignados(leida);
    const entrada = await this.entradaDe(operador, { planilla, suya, persona });
    const sinLoDeLaOrdinaria = { ...entrada, descuentos: soloEmbargos(entrada, conceptos), asuetos: [] };
    const dias = registrado.pago === 'con_su_sueldo' ? { tramos: [] } : comoTramo(registrado);
    return { persona, entrada: entradaDelReciboDeVacaciones(sinLoDeLaOrdinaria, dias) };
  }

  private async entradaDe(
    operador: Operador,
    datos: { planilla: PlanillaDeVacaciones; suya: PlanillaParaLeer; persona: PersonaParaCalcular },
  ): Promise<EntradaDeCalculo> {
    const { grupos, conceptos, armador, politicas } = this.dependencias;
    const { propiedades } = datos.planilla;
    const grupo = (await grupoExistente(grupos, propiedades.grupoDePagoId)).instantanea();
    const [entrada] = await armador.armar(
      {
        ...datos.suya,
        fechaDeDevengo: propiedades.fechaDeDevengo,
        periodicidad: grupo.periodicidad,
        fechaAncla: grupo.fechaAncla,
      },
      { personas: [datos.persona], conceptos: await conceptos.todos(), ...(await politicas.paraCalcular(operador)) },
    );
    return entrada!;
  }

  /** Lo que falta del séptimo de sus semanas y que otro recibo de esta planilla no lleva ya. */
  private async septimosDe(
    operador: Operador,
    datos: { planilla: PlanillaParaLeer; registrado: GocePorPagar; previos: readonly ReciboDeLaPersona[] },
  ): Promise<SeptimoPorCompletar[]> {
    const { planilla, registrado, previos } = datos;
    const { trabajadorId, registradoEn } = registrado;
    const { planillaId } = planilla;
    const goce = { trabajadorId, registradoEn, planillaId, fechas: fechasDe(registrado) };
    const yaEnEsta = new Set(
      previos
        .filter(({ persona }) => persona.trabajadorId === trabajadorId)
        .flatMap(({ recibo }) => recibo.lineas.map(({ semanaDesde }) => semanaDesde)),
    );
    const septimos = await this.dependencias.septimos.de(operador, goce);
    return septimos.filter(({ semanaDesde }) => !yaEnEsta.has(semanaDesde));
  }

  private async aPagar(
    operador: Operador,
    datos: {
      planilla: PlanillaDeVacaciones;
      registrado: GocePorPagar;
      previos: readonly ReciboDeLaPersona[];
      septimos: readonly SeptimoPorCompletar[];
    },
  ): Promise<GoceAPagar> {
    const { valorador } = this.dependencias;
    const { planilla, registrado, previos, septimos } = datos;
    const meses = [...new Set([...mesesDe(registrado), ...septimos.map(mesDelSeptimo)])];
    const deLosMeses = { planilla: planilla.paraLeer, trabajadorId: registrado.trabajadorId, meses, previos };
    const condicion = await valorador.condicion(registrado);
    const leidos = await valorador.datos(operador, registrado);
    const diario = await valorador.diario(operador, { condicion, datos: leidos, fechas: fechasDe(registrado) });
    return {
      novedadId: registrado.novedadId,
      tramos: diario.tramos,
      bonificacionDelMes: await bonificacionDeLosMeses(this.dependencias, deLosMeses),
      septimos,
      fechaDePago: planilla.propiedades.fechaDePago,
      avisos: avisosDelDiario(diario).map(({ codigo }) => codigo),
    };
  }
}
