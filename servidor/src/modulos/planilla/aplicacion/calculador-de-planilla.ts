import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { calcularRecibo } from '../dominio/calculo/motor.js';
import type { EntradaDeCalculo } from '../dominio/calculo/entrada.js';
import type { RecalculoDeDependientes } from '../dominio/ajuste-de-linea.js';
import { ValorDeConceptoFaltante } from '../dominio/calculo/errores-de-calculo.js';
import { recalcularDependientes } from '../dominio/calculo/recalculo.js';
import { EmbargoSinOrden, PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import { esDePrestacionAnual } from '../dominio/datos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import { esNaturalezaDeEmbargo } from '../dominio/naturalezas.js';
import { avisosDeLaFicha } from '../dominio/totales-de-planilla.js';
import type { ArmadorDeEntradas, PlanillaParaArmar } from './armador-de-entradas.js';
import type { CalculadorDePrestacionAnual } from './calculador-de-prestacion-anual.js';
import type { CalculadorDeVacaciones } from './calculador-de-vacaciones.js';
import type { GocesDelCalculo } from './goces-del-calculo.js';
import { exigirGocesRebajables } from './goces-rebajables.js';
import type { CalculadorDeFiniquito, ReciboDelFiniquitoPorRecalcular } from './calculador-de-finiquito.js';
import type { Calculados } from './calculados.js';
import type {
  LectorDeConceptosDeCalculo,
  LectorDePersonasDeCalculo,
  PersonaParaCalcular,
  PlanillaParaLeer,
  PoliticasDeLaPlanilla,
} from './puertos/puertos-de-calculo.js';
import { grupoExistente } from './casos-uso/planillas/dependencias-de-planillas.js';
import type { RepositorioGruposDePago } from './puertos/repositorio-grupos-de-pago.js';

export type { Calculados, PersonaSinRecibo } from './calculados.js';

export interface DependenciasDelCalculador {
  grupos: RepositorioGruposDePago;
  conceptos: LectorDeConceptosDeCalculo;
  /** Da a la empresa los conceptos de ley que le falten antes de leer el catálogo. */
  conceptosDeLey: { ejecutar(operador: Operador): Promise<void> };
  personas: LectorDePersonasDeCalculo;
  armador: ArmadorDeEntradas;
  politicas: PoliticasDeLaPlanilla;
  /** El cálculo de las planillas de finiquito (otro recorrido: personas que terminaron, no períodos del grupo). */
  finiquito: CalculadorDeFiniquito;
  /** El de la planilla de Bono 14: lo que falta del período cerrado a cada persona del grupo. */
  prestacionAnual: CalculadorDePrestacionAnual;
  /** El de las planillas de vacaciones: un recibo por goce. */
  vacaciones: CalculadorDeVacaciones;
  /** Los días de goce que la ordinaria y la complementaria no pagan. */
  goces: Pick<GocesDelCalculo, 'de'>;
}

/** La planilla como la lee el cálculo: su grupo, su período y su tipo. */
export function planillaParaLeerDe(propiedades: Readonly<PropiedadesDePlanilla>): PlanillaParaLeer {
  const { id, grupoDePagoId, tipo, desde, hasta, periodoDePrestacion } = propiedades;
  return {
    planillaId: id.valor,
    grupoDePagoId,
    tipo,
    desde,
    hasta,
    ...(periodoDePrestacion && { periodoDePrestacion }),
  };
}

/**
 * Un embargo solo nace de un descuento programado: uno asignado en la condición (dato anterior a la regla) no se calcula
 * ni se aprueba. El mensaje nombra a la persona y al concepto, nunca la orden (P-14).
 * @throws EmbargoSinOrden con la primera persona que lo tenga.
 */
function exigirSinEmbargosEnLaCondicion(personas: readonly PersonaParaCalcular[]): void {
  for (const persona of personas) {
    const asignados = persona.tramos.flatMap((tramo) => tramo.asignados);
    const embargo = asignados.find(({ concepto }) => esNaturalezaDeEmbargo(concepto.naturaleza));
    if (embargo)
      throw new EmbargoSinOrden({ trabajador: persona.nombre ?? 'La persona', concepto: embargo.concepto.codigo });
  }
}

/** Si a alguien le falta el valor de un concepto, el error dice quién. */
function reciboDe(entrada: EntradaDeCalculo, nombre = 'Una persona'): ReturnType<typeof calcularRecibo> {
  try {
    return calcularRecibo(entrada);
  } catch (error) {
    throw error instanceof ValorDeConceptoFaltante ? error.de(nombre) : error;
  }
}

/** Quien sale de vacaciones sin que su planilla se haya calculado: el pago es anticipado (CT art. 134). */
function avisarVacacionesSinPagar({ recibos }: Calculados, sinPagar: ReadonlySet<string>): void {
  for (const { persona, recibo } of recibos) {
    if (sinPagar.has(persona.trabajadorId)) recibo.avisos.push({ codigo: 'vacaciones_sin_pagar', detalle: null });
  }
}

/** Lee lo que la planilla necesita, arma la entrada de cada persona y corre el motor de cálculo. */
export class CalculadorDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDelCalculador) {}

  /**
   * @throws PlanillaSinRecibos si no hay a quién calcularle.
   * @throws ParametroSinVigencia si falta una cifra de la ley para la fecha de devengo.
   */
  async calcular(
    operador: Operador,
    propiedades: Readonly<PropiedadesDePlanilla>,
    vista: { verEmbargos: boolean } = { verEmbargos: false },
  ): Promise<Calculados> {
    const { grupos, personas } = this.dependencias;
    const paraLeer = planillaParaLeerDe(propiedades);
    await this.dependencias.conceptosDeLey.ejecutar(operador);
    const especial = this.especial(operador, { paraLeer, propiedades, vista });
    if (especial) return especial;
    const lista = await this.leerPersonas(paraLeer);
    if (lista.length !== (await personas.contarTodas(paraLeer))) throw new PlanillaFueraDeAlcance();
    const sinNada = () => new PlanillaSinRecibos(paraLeer.tipo === 'complementaria');
    if (lista.length === 0) throw sinNada();
    const grupo = (await grupoExistente(grupos, propiedades.grupoDePagoId)).instantanea();
    if (paraLeer.tipo !== 'complementaria') exigirSinEmbargosEnLaCondicion(lista);
    const { entradas, sinPagar } = await this.armar(operador, { propiedades, personas: lista });
    const recibos = entradas.map((entrada, i) => reciboDe(entrada, lista[i]?.nombre));
    const resultado = this.correrElMotor(lista, recibos, grupo.periodicidad);
    avisarVacacionesSinPagar(resultado, sinPagar);
    if (resultado.recibos.length === 0) throw sinNada();
    return resultado;
  }

  /** El finiquito, el Bono 14 y las vacaciones no calculan el tiempo del período: cada una tiene su calculador. */
  private especial(
    operador: Operador,
    datos: {
      paraLeer: PlanillaParaLeer;
      propiedades: Readonly<PropiedadesDePlanilla>;
      vista: { verEmbargos: boolean };
    },
  ): Promise<Calculados> | null {
    const { paraLeer, propiedades, vista } = datos;
    const { finiquito, prestacionAnual, vacaciones } = this.dependencias;
    if (paraLeer.tipo === 'finiquito') return finiquito.calcular(operador, paraLeer, vista);
    if (esDePrestacionAnual(paraLeer.tipo)) return prestacionAnual.calcular(operador, paraLeer);
    return paraLeer.tipo === 'vacaciones' ? vacaciones.calcular(operador, paraLeer, propiedades) : null;
  }

  /**
   * Lo que se recalcula al ajustar una línea de una persona de la planilla: con los datos de hoy, lo que depende de las
   * demás líneas (§24); en un finiquito, solo las cuotas del IGSS y los aportes sobre lo que quedó.
   * @throws PlanillaSinRecibos si la persona ya no entra en la planilla.
   */
  async recalculoDe(
    operador: Operador,
    datos: {
      propiedades: Readonly<PropiedadesDePlanilla>;
      recibo: { trabajadorId: string; periodoDesde: string } & Omit<ReciboDelFiniquitoPorRecalcular, 'calculadaEn'>;
    },
  ): Promise<RecalculoDeDependientes> {
    const { propiedades, recibo } = datos;
    const paraLeer = planillaParaLeerDe(propiedades);
    if (paraLeer.tipo === 'finiquito') {
      const delFiniquito = { ...recibo, calculadaEn: propiedades.calculadaEn };
      return this.dependencias.finiquito.recalculoDeCuotas(operador, paraLeer, delFiniquito);
    }
    if (esDePrestacionAnual(paraLeer.tipo)) return this.dependencias.prestacionAnual.recalculoDe();
    if (paraLeer.tipo === 'vacaciones')
      return this.dependencias.vacaciones.recalculoDe(operador, { paraLeer, propiedades }, recibo);
    const lista = (await this.leerPersonas(paraLeer)).filter(
      ({ trabajadorId }) => trabajadorId === datos.recibo.trabajadorId,
    );
    const {
      entradas: [entrada],
    } = await this.armar(operador, { propiedades: datos.propiedades, personas: lista });
    if (entrada === undefined) throw new PlanillaSinRecibos();
    return (lineas) => recalcularDependientes(entrada, lineas);
  }

  private async leerPersonas(paraLeer: PlanillaParaLeer): Promise<PersonaParaCalcular[]> {
    return this.dependencias.personas.leer(paraLeer, await this.dependencias.conceptos.todos());
  }

  private async armar(
    operador: Operador,
    datos: { propiedades: Readonly<PropiedadesDePlanilla>; personas: PersonaParaCalcular[] },
  ): Promise<{ entradas: EntradaDeCalculo[]; sinPagar: ReadonlySet<string> }> {
    const { grupos, conceptos, armador, politicas } = this.dependencias;
    const { propiedades, personas } = datos;
    const grupo = (await grupoExistente(grupos, propiedades.grupoDePagoId)).instantanea();
    const politica = await politicas.paraCalcular(operador);
    const paraArmar: PlanillaParaArmar = {
      ...planillaParaLeerDe(propiedades),
      fechaDeDevengo: propiedades.fechaDeDevengo,
      periodicidad: grupo.periodicidad,
      fechaAncla: grupo.fechaAncla,
    };
    const goces = await this.dependencias.goces.de(operador, paraArmar, personas);
    // La complementaria no paga la condición.
    if (paraArmar.tipo !== 'complementaria') exigirGocesRebajables(personas, goces, paraArmar);
    const datosDeEntrada = { personas, conceptos: await conceptos.todos(), ...politica, goces: goces.dias };
    return { entradas: await armador.armar(paraArmar, datosDeEntrada), sinPagar: goces.sinPagar };
  }

  private correrElMotor(
    personas: readonly PersonaParaCalcular[],
    resultados: ReturnType<typeof calcularRecibo>[],
    periodicidad: PlanillaParaArmar['periodicidad'],
  ): Calculados {
    const calculados: Calculados = { recibos: [], sinRecibo: [] };
    personas.forEach((persona, i) => {
      const calculo = resultados[i];
      if (calculo === undefined) return;
      if (!calculo.hayRecibo) {
        calculados.sinRecibo.push({ trabajadorId: persona.trabajadorId, codigo: calculo.aviso.codigo });
        return;
      }
      const avisos = [...calculo.recibo.avisos, ...avisosDeLaFicha(persona, periodicidad)];
      calculados.recibos.push({ persona, recibo: { ...calculo.recibo, avisos } });
    });
    return calculados;
  }
}
