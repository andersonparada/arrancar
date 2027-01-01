import type { OrdenParaMedir } from '../dominio/calculo/orden-para-medir.js';
import { unoPorUno } from '../../core/compartido/aplicacion/concurrencia.js';
import { asuetosConMinimo, conLosDiasPrevios } from './asuetos-de-la-persona.js';
import type { AsuetoDePlanilla } from '../dominio/asuetos-de-planilla.js';
import type { AsuetoConcedido } from '../dominio/asuetos-por-fiesta-local.js';
import type { EscalonDeSuspension } from '../dominio/cifras.js';
import type {
  ConceptoDeCalculo,
  ConfiguracionDeCalculo,
  DescuentoDeCalculo,
  EmpresaDeCalculo,
  EntradaDeCalculo,
  ParametrosDeCalculo,
  SuspensionDeCalculo,
} from '../dominio/calculo/entrada.js';
import { NADA_PAGADO } from '../dominio/calculo/ya-pagado.js';
import { DATOS_PATRONALES_POR_OMISION, empresaDeCalculo } from '../dominio/datos-patronales.js';
import type { Periodicidad } from '../dominio/datos-de-puesto.js';
import { aniosDelPeriodo } from '../dominio/periodos-de-planilla.js';
import type { MinimoDeLey } from '../dominio/salario-minimo.js';
import { MinimosPorFecha } from './minimos-por-fecha.js';
import { parametrosDeCalculo } from './parametros-de-calculo.js';
import { rangoGanado, type HistoriaDeLasComisiones } from './historia-de-comisiones.js';
import type { HistoriaDeComisiones } from '../dominio/calculo/periodo-ganado.js';
import type { CalendarioLaboralDePlanilla } from './calendario-laboral-de-planilla.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type {
  AcumuladosDeLaPersona,
  FiestaDeLaLocalidad,
  LectorDeAcumulados,
  LectorDeDescuentosDeCalculo,
  LectorDeFiestas,
  PersonaParaCalcular,
  PlanillaParaLeer,
} from './puertos/puertos-de-calculo.js';
import type { RepositorioDeDatosPatronales } from './puertos/repositorio-de-datos-patronales.js';

/** Lo que el armador lee para completar la entrada del motor: la ley, el calendario, las fiestas y lo acumulado. */
export interface DependenciasDelArmador {
  cifras: Pick<LectorDeCifras, 'parametro' | 'escalaDeSuspension' | 'salarioMinimo' | 'circunscripcionDe'>;
  calendario: Pick<CalendarioLaboralDePlanilla, 'asuetosDelAnio'>;
  fiestas: LectorDeFiestas;
  asuetosDeLaEmpresa(localidadIds: string[]): Promise<AsuetoConcedido[]>;
  acumulados: LectorDeAcumulados;
  descuentos: LectorDeDescuentosDeCalculo;
  datosPatronales: RepositorioDeDatosPatronales;
  /** Lo del período en que se ganaron las comisiones (PL-COM-d). */
  comisiones: Pick<HistoriaDeLasComisiones, 'de'>;
}

/** La planilla que se calcula, con lo que su grupo y sus fechas aportan. */
export interface PlanillaParaArmar extends PlanillaParaLeer {
  fechaDeDevengo: string;
  periodicidad: Periodicidad;
  fechaAncla: string;
}

/** Lo que es igual para todas las personas de la planilla. */
interface ComunDeLaPlanilla {
  parametros: ParametrosDeCalculo;
  escala: EscalonDeSuspension[];
  empresa: EmpresaDeCalculo;
  asuetosDeLey: AsuetoDePlanilla[];
}

/** Lo que se necesita para armar las entradas de todas las personas. */
interface DatosParaArmar {
  personas: readonly PersonaParaCalcular[];
  conceptos: readonly ConceptoDeCalculo[];
  configuracion: ConfiguracionDeCalculo;
  diasDeLaMismaSuspension: number;
  /** Los días de goce de cada persona que la planilla no paga. */
  goces?: ReadonlyMap<string, EntradaDeCalculo['goces']>;
}

/** Lo leído una sola vez para toda la planilla, más los mínimos que se van buscando. */
interface ContextoDelArmado {
  planilla: PlanillaParaArmar;
  datos: DatosParaArmar;
  comun: ComunDeLaPlanilla;
  acumulado: Map<string, AcumuladosDeLaPersona>;
  descuentos: Map<string, DescuentoDeCalculo[]>;
  ordenes: Map<string, OrdenParaMedir[]>;
  fiestas: FiestaDeLaLocalidad[];
  deLaEmpresa: AsuetoConcedido[];
  minimos: MinimosPorFecha;
  historias: Map<string, HistoriaDeComisiones>;
}

const enLaEntrada = (minimo: MinimoDeLey | null) => ({
  minimoDiario: minimo?.diario ?? null,
  minimoMensual: minimo?.mensual ?? null,
});

/** El mínimo con que se compara el recibo entero: el de la actividad del último tramo en la fecha de devengo. */
const minimoDelRecibo = (persona: PersonaParaCalcular, planilla: PlanillaParaArmar) => ({
  actividad: persona.tramos[persona.tramos.length - 1]?.condicion.actividad,
  departamento: persona.departamentoCodigo,
  fecha: planilla.fechaDeDevengo,
});

const suspensionDe = (
  escala: SuspensionDeCalculo['escala'],
  acumulado: AcumuladosDeLaPersona | undefined,
): SuspensionDeCalculo => ({
  escala,
  diasYaCubiertos: acumulado?.diasYaCubiertos ?? '0',
  inicioDeLaSuspension: acumulado?.inicioDeLaSuspension ?? null,
});

/** Sus descuentos, las órdenes de embargo con que se mide lo que está en disputa y sus comisiones de antes. */
const deSuTrabajador = ({ descuentos, ordenes, historias }: ContextoDelArmado, trabajadorId: string) => ({
  historiaDeComisiones: historias.get(trabajadorId),
  descuentos: descuentos.get(trabajadorId) ?? [],
  ordenesDeEmbargo: ordenes.get(trabajadorId) ?? [],
});

/**
 * Arma, para cada persona de la planilla, la entrada del motor de cálculo con lo que la base y la ley dicen: cifras por
 * fecha de devengo, escala de suspensión, asuetos de la persona, salario mínimo de su circunscripción y lo
 * acumulado por otras planillas. El motor mismo es dominio puro y no consulta nada.
 */
export class ArmadorDeEntradas {
  constructor(private readonly dependencias: DependenciasDelArmador) {}

  /** @throws ParametroSinVigencia si falta una cifra de la ley para la fecha de devengo. */
  async armar(planilla: PlanillaParaArmar, datos: DatosParaArmar): Promise<EntradaDeCalculo[]> {
    const contexto = await this.contextoDe(planilla, datos);
    const entradas: EntradaDeCalculo[] = [];
    for (const persona of datos.personas) entradas.push(await this.entradaDe(persona, contexto));
    return entradas;
  }

  private async contextoDe(planilla: PlanillaParaArmar, datos: DatosParaArmar): Promise<ContextoDelArmado> {
    const { acumulados, fiestas } = this.dependencias;
    const trabajadorIds = datos.personas.map((persona) => persona.trabajadorId);
    const localidades = [...new Set(datos.personas.map((persona) => persona.localidadId))];
    return {
      planilla,
      datos,
      comun: await this.comunDe(planilla, datos.configuracion),
      acumulado: await acumulados.de(planilla, {
        trabajadorIds,
        diasDeLaMismaSuspension: datos.diasDeLaMismaSuspension,
      }),
      descuentos: await this.dependencias.descuentos.de(planilla, trabajadorIds),
      ordenes: await this.dependencias.descuentos.ordenesDeEmbargo(planilla, trabajadorIds),
      fiestas: await fiestas.activasDe(localidades),
      deLaEmpresa: await this.dependencias.asuetosDeLaEmpresa(localidades),
      minimos: new MinimosPorFecha(this.dependencias.cifras),
      historias: await this.historiasDe(planilla, datos.personas),
    };
  }

  private historiasDe(planilla: PlanillaParaArmar, personas: readonly PersonaParaCalcular[]) {
    const deQuienes = personas.map(({ trabajadorId, localidadId, trabajador }) => ({
      trabajadorId,
      localidadId,
      esMadre: trabajador.esMadre,
    }));
    const anotadas = personas.flatMap(({ novedades }) => novedades);
    return this.dependencias.comisiones.de(planilla.planillaId, deQuienes, rangoGanado(planilla, anotadas));
  }

  private async entradaDe(persona: PersonaParaCalcular, contexto: ContextoDelArmado): Promise<EntradaDeCalculo> {
    const { planilla, datos, comun } = contexto;
    const acumulado = contexto.acumulado.get(persona.trabajadorId);
    return {
      periodo: { desde: planilla.desde, hasta: planilla.hasta },
      complementaria: planilla.tipo === 'complementaria',
      periodicidad: planilla.periodicidad,
      fechaAncla: planilla.fechaAncla,
      tramos: persona.tramos,
      conceptos: datos.conceptos,
      ...(await this.novedadesDe(persona, contexto)),
      condicionesDeOtrasFechas: acumulado?.condicionesDeOtrasFechas ?? [],
      asuetos: await asuetosConMinimo(persona, { ...contexto, deLey: comun.asuetosDeLey, periodo: planilla }),
      trabajador: { ...persona.trabajador, diasSinDocumentoPrevios: acumulado?.diasSinDocumentoPrevios ?? '0' },
      empresa: comun.empresa,
      parametros: comun.parametros,
      configuracion: datos.configuracion,
      suspension: suspensionDe(comun.escala, acumulado),
      ...enLaEntrada(await contexto.minimos.de(minimoDelRecibo(persona, planilla))),
      localidadSinDepartamento: persona.departamentoCodigo === null,
      aplicadoEnElMes: acumulado?.aplicadoEnElMes ?? new Map(),
      ...deSuTrabajador(contexto, persona.trabajadorId),
      goces: datos.goces?.get(persona.trabajadorId),
    };
  }

  /** Las novedades con el mínimo de su fecha y lo que otras planillas ya pagaron. */
  private async novedadesDe(persona: PersonaParaCalcular, { acumulado, minimos }: ContextoDelArmado) {
    const { novedades, novedadesPrevias, yaTomadas } = await minimos.paraLasNovedades(persona);
    const yaPagado = { ...NADA_PAGADO, ...acumulado.get(persona.trabajadorId)?.yaPagado, novedades: yaTomadas };
    return { novedades, novedadesPrevias, yaPagado };
  }

  /** @throws ProvisionDeIndemnizacionSinCifra si la cifra no está vigente. */
  private async comunDe(
    planilla: PlanillaParaArmar,
    configuracion: ConfiguracionDeCalculo,
  ): Promise<ComunDeLaPlanilla> {
    const { cifras, calendario, datosPatronales } = this.dependencias;
    const patronales = (await datosPatronales.obtener()) ?? DATOS_PATRONALES_POR_OMISION;
    const delAnio = await unoPorUno(aniosDelPeriodo(conLosDiasPrevios(planilla)), (anio) =>
      calendario.asuetosDelAnio(anio),
    );
    return {
      parametros: await parametrosDeCalculo(cifras, { planilla, configuracion }),
      escala: await cifras.escalaDeSuspension(planilla.fechaDeDevengo),
      empresa: empresaDeCalculo(patronales),
      asuetosDeLey: delAnio.flat(),
    };
  }
}
