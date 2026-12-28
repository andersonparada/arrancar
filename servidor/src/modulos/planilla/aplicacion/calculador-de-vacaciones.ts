import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ConceptoDeCalculo, EntradaDeCalculo } from '../dominio/calculo/entrada.js';
import { recalcularDependientes } from '../dominio/calculo/recalculo.js';
import {
  calcularReciboDeVacaciones,
  entradaDelReciboDeVacaciones,
  type GoceAPagar,
} from '../dominio/calculo/recibo-de-vacaciones.js';
import type { RecalculoDeDependientes } from '../dominio/ajuste-de-linea.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import { esNaturalezaDeEmbargo } from '../dominio/naturalezas.js';
import { primerDiaDelMes, ultimoDiaDelMes } from '../dominio/periodos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import { avisosDeLaFicha } from '../dominio/totales-de-planilla.js';
import type { ArmadorDeEntradas } from './armador-de-entradas.js';
import type { Calculados, ReciboDeLaPersona } from './calculados.js';
import { grupoExistente } from './casos-uso/planillas/dependencias-de-planillas.js';
import { fechasDe } from './goces-del-calculo.js';
import { avisosDelDiario } from './pago-del-goce.js';
import type {
  LectorDeAcumulados,
  LectorDeConceptosDeCalculo,
  LectorDePersonasDeCalculo,
  PersonaParaCalcular,
  PlanillaParaLeer,
  PoliticasDeLaPlanilla,
} from './puertos/puertos-de-calculo.js';
import type { ConsultasDeGocesDelCalculo, GoceRegistrado } from './puertos/puertos-de-vacaciones.js';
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
  goce: GoceAPagar;
}

/** Los conceptos de la condición no van en el recibo de vacaciones: su sueldo y sus descuentos siguen en la ordinaria. */
const sinAsignados = (persona: PersonaParaCalcular): PersonaParaCalcular => ({
  ...persona,
  novedades: [],
  novedadesPrevias: [],
  tramos: persona.tramos.map((tramo) => ({ ...tramo, asignados: [] })),
});

/** De los descuentos programados, solo los embargos alcanzan las vacaciones; las cuotas de préstamos y anticipos no. */
function soloEmbargos(entrada: EntradaDeCalculo, conceptos: readonly ConceptoDeCalculo[]) {
  const embargos = new Set(conceptos.filter((c) => esNaturalezaDeEmbargo(c.naturaleza)).map(({ id }) => id));
  return entrada.descuentos.filter(({ conceptoId }) => embargos.has(conceptoId));
}

const mesesDe = (goce: GoceRegistrado): string[] => [...new Set(fechasDe(goce).map((fecha) => fecha.slice(0, 7)))];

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
    const lista = await this.porPagarConCandado(paraLeer);
    if (lista.length !== (await goces.contarPorPagar(planilla.paraLeer))) throw new PlanillaFueraDeAlcance();
    if (lista.length === 0) throw new PlanillaSinRecibos();
    const recibos: ReciboDeLaPersona[] = [];
    for (const registrado of lista) {
      const previos = recibos;
      const { persona, entrada, goce } = await this.preparar(operador, { planilla, registrado, previos });
      const recibo = calcularReciboDeVacaciones(entrada, goce);
      const avisos = [...recibo.avisos, ...avisosDeLaFicha(persona, entrada.periodicidad)];
      const periodo = { desde: registrado.primerDia, hasta: registrado.ultimoDia };
      recibos.push({ persona, recibo: { ...recibo, avisos }, periodo, novedadIds: [registrado.novedadId] });
    }
    return { recibos, sinRecibo: [] };
  }

  /** Con el candado de sus personas y leídos otra vez: un goce anulado mientras se esperaba ya no se paga. */
  private async porPagarConCandado(planilla: PlanillaParaLeer): Promise<GoceRegistrado[]> {
    const { goces } = this.dependencias;
    const leidos = await goces.porPagar(planilla);
    await goces.bloquearPersonas(leidos.map(({ trabajadorId }) => trabajadorId));
    return goces.porPagar(planilla);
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
    const { entrada } = await this.preparar(operador, { planilla, registrado, previos: [] });
    // El mínimo ya se aplicó día por día en el salario diario.
    return (lineas) => ({ ...recalcularDependientes(entrada, lineas), bajoElMinimo: false });
  }

  private async preparar(
    operador: Operador,
    datos: { planilla: PlanillaDeVacaciones; registrado: GoceRegistrado; previos: readonly ReciboDeLaPersona[] },
  ): Promise<GocePorCalcular> {
    const { planilla, registrado, previos } = datos;
    const suya = { ...planilla.paraLeer, desde: registrado.primerDia, hasta: registrado.ultimoDia };
    const conceptos = await this.dependencias.conceptos.todos();
    const leida = (await this.dependencias.personas.leer(suya, conceptos)).find(
      ({ trabajadorId }) => trabajadorId === registrado.trabajadorId,
    );
    if (!leida) throw new PlanillaFueraDeAlcance();
    const persona = sinAsignados(leida);
    const entrada = await this.entradaDe(operador, { planilla, suya, persona });
    const goce = await this.aPagar(operador, { planilla, registrado, previos });
    const sinLoDeLaOrdinaria = { ...entrada, descuentos: soloEmbargos(entrada, conceptos), asuetos: [] };
    return { persona, entrada: entradaDelReciboDeVacaciones(sinLoDeLaOrdinaria, goce), goce };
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

  private async aPagar(
    operador: Operador,
    datos: { planilla: PlanillaDeVacaciones; registrado: GoceRegistrado; previos: readonly ReciboDeLaPersona[] },
  ): Promise<GoceAPagar> {
    const { valorador } = this.dependencias;
    const { planilla, registrado } = datos;
    const condicion = await valorador.condicion(registrado);
    const leidos = await valorador.datos(operador, registrado);
    const diario = await valorador.diario(operador, { condicion, datos: leidos, fechas: fechasDe(registrado) });
    return {
      novedadId: registrado.novedadId,
      tramos: diario.tramos,
      bonificacionDelMes: await this.bonificacionDe(datos),
      fechaDePago: planilla.propiedades.fechaDePago,
      avisos: avisosDelDiario(diario).map(({ codigo }) => codigo),
    };
  }

  /** La bonificación de cada mes del goce que ya pagan otras planillas, más la de los goces anteriores de esta. */
  private async bonificacionDe({
    planilla,
    registrado,
    previos,
  }: {
    planilla: PlanillaDeVacaciones;
    registrado: GoceRegistrado;
    previos: readonly ReciboDeLaPersona[];
  }): Promise<Map<string, number>> {
    const { acumulados, conceptos } = this.dependencias;
    const bono = (await conceptos.todos()).find((c) => c.claveDeSistema === 'bonificacion_incentivo');
    const porMes = new Map<string, number>();
    for (const mes of mesesDe(registrado)) {
      const primero = primerDiaDelMes(`${mes}-01`);
      const delMes = { ...planilla.paraLeer, desde: primero, hasta: ultimoDiaDelMes(primero) };
      const filtro = { trabajadorIds: [registrado.trabajadorId], diasDeLaMismaSuspension: 0 };
      const aplicado = (await acumulados.de(delMes, filtro)).get(registrado.trabajadorId)?.aplicadoEnElMes;
      porMes.set(mes, (aplicado?.get(bono?.id ?? '') ?? 0) + deLosPrevios(previos, registrado.trabajadorId, mes));
    }
    return porMes;
  }
}

const deLosPrevios = (previos: readonly ReciboDeLaPersona[], trabajadorId: string, mes: string): number =>
  previos
    .filter(({ persona }) => persona.trabajadorId === trabajadorId)
    .flatMap(({ recibo }) => recibo.lineas)
    .filter(({ naturaleza, fecha }) => naturaleza === 'bonificacion_incentivo' && fecha?.startsWith(mes))
    .reduce((suma, { monto }) => suma + monto, 0);
