import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { asuetosDeLaPersona } from '../dominio/asuetos-por-fiesta-local.js';
import type { AsuetoDePlanilla } from '../dominio/asuetos-de-planilla.js';
import type { EscalonDeSuspension } from '../dominio/cifras.js';
import type {
  ConceptoDeCalculo,
  ConfiguracionDeCalculo,
  EmpresaDeCalculo,
  EntradaDeCalculo,
  ParametrosDeCalculo,
  SuspensionDeCalculo,
} from '../dominio/calculo/entrada.js';
import { NADA_PAGADO } from '../dominio/calculo/ya-pagado.js';
import { DATOS_PATRONALES_POR_OMISION } from '../dominio/datos-patronales.js';
import type { Periodicidad } from '../dominio/datos-de-puesto.js';
import { ParametroSinVigencia, ProvisionDeIndemnizacionSinCifra } from '../dominio/errores.js';
import { aniosDelPeriodo } from '../dominio/periodos-de-planilla.js';
import type { CalendarioLaboralDePlanilla } from './calendario-laboral-de-planilla.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type {
  AcumuladosDeLaPersona,
  FiestaDeLaLocalidad,
  LectorDeAcumulados,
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
  acumulados: LectorDeAcumulados;
  datosPatronales: RepositorioDeDatosPatronales;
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
}

/** Lo leído una sola vez para toda la planilla, más la memoria de los mínimos ya buscados. */
interface ContextoDelArmado {
  planilla: PlanillaParaArmar;
  datos: DatosParaArmar;
  comun: ComunDeLaPlanilla;
  acumulado: Map<string, AcumuladosDeLaPersona>;
  fiestas: FiestaDeLaLocalidad[];
  minimos: Map<string, number | null>;
}

const suspensionDe = (
  escala: SuspensionDeCalculo['escala'],
  acumulado: AcumuladosDeLaPersona | undefined,
): SuspensionDeCalculo => ({
  escala,
  diasYaCubiertos: acumulado?.diasYaCubiertos ?? '0',
  inicioDeLaSuspension: acumulado?.inicioDeLaSuspension ?? null,
});

/**
 * Arma, para cada persona de la planilla, la entrada del motor de cálculo con lo que la base y la ley dicen: cifras por
 * fecha de devengo, escala de suspensión, asuetos de ley y de la localidad, salario mínimo de su circunscripción y lo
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
    return {
      planilla,
      datos,
      comun: await this.comunDe(planilla, datos.configuracion),
      acumulado: await acumulados.de(planilla, {
        trabajadorIds,
        diasDeLaMismaSuspension: datos.diasDeLaMismaSuspension,
      }),
      fiestas: await fiestas.activasDe([...new Set(datos.personas.map((persona) => persona.localidadId))]),
      minimos: new Map(),
    };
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
      novedades: persona.novedades,
      novedadesPrevias: persona.novedadesPrevias,
      yaPagado: { ...NADA_PAGADO, ...acumulado?.yaPagado, novedades: persona.novedadesYaTomadas },
      asuetos: this.asuetosDe(persona, contexto),
      trabajador: { ...persona.trabajador, diasSinDocumentoPrevios: acumulado?.diasSinDocumentoPrevios ?? '0' },
      empresa: comun.empresa,
      parametros: comun.parametros,
      configuracion: datos.configuracion,
      suspension: suspensionDe(comun.escala, acumulado),
      minimoDiario: await this.minimoDe(persona, contexto),
      localidadSinDepartamento: persona.departamentoCodigo === null,
      aplicadoEnElMes: acumulado?.aplicadoEnElMes ?? new Map(),
    };
  }

  /** Los asuetos de ley (los del 10 de mayo, solo si es madre) y los de la fiesta de su localidad. */
  private asuetosDe(persona: PersonaParaCalcular, { planilla, comun, fiestas }: ContextoDelArmado) {
    const propias = fiestas.filter(({ localidadId }) => localidadId === persona.localidadId);
    return asuetosDeLaPersona(comun.asuetosDeLey, {
      fiestas: propias,
      periodo: planilla,
      esMadre: persona.trabajador.esMadre,
    });
  }

  /** @throws ProvisionDeIndemnizacionSinCifra si la cifra no está vigente. */
  private async cifraDeIndemnizacion(fecha: string): Promise<string> {
    try {
      return (await this.dependencias.cifras.parametro('provision_indemnizacion_fiscal_pct', fecha)).valor;
    } catch (error) {
      if (error instanceof ParametroSinVigencia) throw new ProvisionDeIndemnizacionSinCifra(fecha);
      throw error;
    }
  }

  /** La cifra de la indemnización solo se pide si la empresa la provisiona (§22.12). */
  private async comunDe(
    planilla: PlanillaParaArmar,
    configuracion: ConfiguracionDeCalculo,
  ): Promise<ComunDeLaPlanilla> {
    const { cifras, calendario, datosPatronales } = this.dependencias;
    const valor = async (clave: Parameters<typeof cifras.parametro>[0]) =>
      (await cifras.parametro(clave, planilla.fechaDeDevengo)).valor;
    const patronales = (await datosPatronales.obtener()) ?? DATOS_PATRONALES_POR_OMISION;
    const delAnio = await Promise.all(aniosDelPeriodo(planilla).map((anio) => calendario.asuetosDelAnio(anio)));
    return {
      parametros: {
        bonificacionIncentivoMensual: await valor('bonificacion_incentivo_mensual'),
        igssLaboralPct: await valor('igss_laboral_pct'),
        igssPatronalPct: await valor('igss_patronal_pct'),
        irtraPct: await valor('irtra_pct'),
        intecapPct: await valor('intecap_pct'),
        recargoHoraExtraPct: await valor('recargo_hora_extra_pct'),
        provisionIndemnizacionFiscalPct:
          configuracion.indemnizacion === 'fiscal' ? await this.cifraDeIndemnizacion(planilla.fechaDeDevengo) : '0',
      },
      escala: await cifras.escalaDeSuspension(planilla.fechaDeDevengo),
      empresa: { estadoDeInscripcion: patronales.estadoDeInscripcion, aplicaIntecap: patronales.aplicaIntecap },
      asuetosDeLey: delAnio.flat(),
    };
  }

  /** El mínimo diario (centavos) de la actividad del último tramo y la circunscripción de la localidad; `null` si no se sabe. */
  private async minimoDe(
    persona: PersonaParaCalcular,
    { planilla, minimos }: Pick<ContextoDelArmado, 'planilla' | 'minimos'>,
  ): Promise<number | null> {
    const actividad = persona.tramos[persona.tramos.length - 1]?.condicion.actividad;
    if (actividad === undefined || persona.departamentoCodigo === null) return null;
    const llave = `${actividad}|${persona.departamentoCodigo}`;
    if (!minimos.has(llave)) minimos.set(llave, await this.buscarMinimo(llave, planilla));
    return minimos.get(llave) ?? null;
  }

  private async buscarMinimo(llave: string, planilla: PlanillaParaArmar): Promise<number | null> {
    const [actividad = '', departamento = ''] = llave.split('|');
    const { cifras } = this.dependencias;
    const fecha = planilla.fechaDeDevengo;
    const circunscripcion = await cifras.circunscripcionDe(departamento, fecha);
    if (circunscripcion === null) return null;
    try {
      const salario = await cifras.salarioMinimo(
        actividad as Parameters<typeof cifras.salarioMinimo>[0],
        circunscripcion.circunscripcion,
        fecha,
      );
      return aCentavos(salario.diario);
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
