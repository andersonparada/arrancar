import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import type { ConceptoDeCalculo, DescuentoDeCalculo } from '../dominio/calculo/entrada.js';
import { compararConElMinimo } from '../dominio/calculo/finiquito/minimo-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from '../dominio/calculo/finiquito/tipos-de-descuentos.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { LectorDeDescuentosDeCalculo, PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type {
  LectorDeAutorizacionDeAnticipos,
  LectorDeDepartamentosDeLocalidades,
  LectorDeOrdinarioDeLaVentana,
  OrdinarioDeLaVentana,
  PoliticaDeDescuentosDelFiniquito,
} from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

export interface DependenciasDelArmadorDeDescuentos {
  descuentos: LectorDeDescuentosDeCalculo;
  cifras: Pick<LectorDeCifras, 'parametro' | 'circunscripcionDe' | 'salarioMinimo'>;
  localidades: LectorDeDepartamentosDeLocalidades;
  autorizaciones: LectorDeAutorizacionDeAnticipos;
  /** Lo ordinario de los últimos días de quien cobra a destajo: su salario diario equivalente. */
  ventanas: LectorDeOrdinarioDeLaVentana;
}

/** Lo que se necesita para armar los descuentos de las relaciones que se liquidan. */
export interface DatosParaLosDescuentos {
  relaciones: readonly RelacionPorLiquidar[];
  politica: PoliticaDeDescuentosDelFiniquito;
  catalogo: readonly ConceptoDeCalculo[];
  /** El día del cálculo: lo notificado hasta él se retiene aunque sea posterior a la fecha de fin. */
  hoy: string;
}

type Cifras = DependenciasDelArmadorDeDescuentos['cifras'];

/** Lo que se lee una sola vez para todas las personas que se liquidan. */
interface ComunDeLasPersonas {
  hoy: string;
  programados: Map<string, DescuentoDeCalculo[]>;
  minimos: Map<string, number | null>;
  ventanas: Map<string, OrdinarioDeLaVentana>;
  /** Los topes de ley vigentes a la fecha de fin de cada persona, por esa fecha (§37.6). */
  parametros: Map<string, DatosDeDescuentosDelFiniquito['parametros']>;
  conceptoPorId: DatosDeDescuentosDelFiniquito['conceptoPorId'];
  politica: PoliticaDeDescuentosDelFiniquito;
}

/** Si gana el mínimo o menos y si se pudo comparar: con salario diario equivalente por hora o a destajo (CT art. 96 a). */
function delSalario(relacion: RelacionPorLiquidar, minimoDiario: number | null, ventana: OrdinarioDeLaVentana | null) {
  const comparacion = compararConElMinimo(relacion, minimoDiario, ventana);
  return { noSuperaElMinimo: comparacion === 'no_supera', salarioComparable: comparacion !== 'desconocido' };
}

/**
 * Arma, por persona, lo que el finiquito necesita para medir sus descuentos programados (§23.5, PL-8f): los descuentos con
 * su saldo y lo descontado en el mes de la fecha de fin, los topes de ley, el salario mínimo de su actividad y la política de
 * la empresa. Los descuentos se leen con el mismo lector del cálculo ordinario: el saldo no se calcula dos veces.
 */
export class ArmadorDeDescuentosDelFiniquito {
  constructor(private readonly dependencias: DependenciasDelArmadorDeDescuentos) {}

  /** Los datos de cada persona, por su id de trabajador. */
  async armar(
    planilla: PlanillaParaLeer,
    datos: DatosParaLosDescuentos,
  ): Promise<Map<string, DatosDeDescuentosDelFiniquito>> {
    const { relaciones, politica, catalogo } = datos;
    const programados = await this.programados(planilla, { relaciones, hoy: datos.hoy });
    const minimos = await this.minimos(relaciones);
    const parametros = await this.parametros(relaciones);
    const ventanas = await this.ventanas(relaciones, politica.diasParaSalarioEquivalente);
    const conceptoPorId = new Map(catalogo.map((concepto) => [concepto.id, concepto]));
    const delasPersonas = { hoy: datos.hoy, programados, minimos, ventanas, parametros, conceptoPorId, politica };
    const resultado = new Map<string, DatosDeDescuentosDelFiniquito>();
    for (const relacion of relaciones) {
      resultado.set(relacion.trabajadorId, await this.deLaRelacion(relacion, delasPersonas));
    }
    return resultado;
  }

  /** Lo de una persona: sus descuentos, su mínimo y la política con la autorización de su anticipo. */
  private async deLaRelacion(
    relacion: RelacionPorLiquidar,
    comun: ComunDeLasPersonas,
  ): Promise<DatosDeDescuentosDelFiniquito> {
    const minimoDiario = comun.minimos.get(relacion.relacionId) ?? null;
    const { politica } = comun;
    return {
      descuentos: comun.programados.get(relacion.trabajadorId) ?? [],
      fechaDeFin: relacion.fechaDeFin,
      fechaDelCalculo: comun.hoy > relacion.fechaDeFin ? comun.hoy : relacion.fechaDeFin,
      conceptoPorId: comun.conceptoPorId,
      parametros: comun.parametros.get(relacion.fechaDeFin) ?? (await this.parametrosA(relacion.fechaDeFin)),
      reglas: politica.embargos,
      minimoDiario,
      unidadDelSalario: relacion.unidadDelSalario,
      jornada: relacion.jornada,
      ...delSalario(relacion, minimoDiario, comun.ventanas.get(relacion.trabajadorId) ?? null),
      politica: await this.politicaDe(relacion, politica),
    };
  }

  /** Lo que de la política rige para la persona: el porcentaje en texto y si su anticipo puede tomar el aguinaldo. */
  private async politicaDe(relacion: RelacionPorLiquidar, politica: PoliticaDeDescuentosDelFiniquito) {
    return {
      saldoDeAnticipos: politica.saldoDeAnticipos,
      anticipoContraAguinaldoYBono14: await this.contraAguinaldo(relacion, politica),
      limiteDeVoluntariosPct: politica.limiteDeVoluntariosPct?.toFixed(4) ?? null,
    };
  }

  /** El anticipo toma el aguinaldo y el Bono 14 solo con la clave `con_autorizacion` y la autorización guardada. */
  private async contraAguinaldo(relacion: RelacionPorLiquidar, politica: PoliticaDeDescuentosDelFiniquito) {
    if (politica.anticipoContraAguinaldoYBono14 !== 'con_autorizacion') return false;
    return this.dependencias.autorizaciones.autorizada(relacion.trabajadorId);
  }

  /** Lo ordinario de la ventana de quienes no tienen un salario en su condición (a destajo o por tarea). */
  private async ventanas(
    relaciones: readonly RelacionPorLiquidar[],
    dias: number,
  ): Promise<Map<string, OrdinarioDeLaVentana>> {
    const aDestajo = relaciones.filter(({ salarioBase }) => salarioBase === null);
    if (aDestajo.length === 0) return new Map();
    return this.dependencias.ventanas.de(aDestajo, dias);
  }

  /** Los topes de ley de los embargos vigentes a la fecha de fin de cada persona (§37.6), una lectura por fecha. */
  private async parametros(
    relaciones: readonly RelacionPorLiquidar[],
  ): Promise<Map<string, DatosDeDescuentosDelFiniquito['parametros']>> {
    const resultado = new Map<string, DatosDeDescuentosDelFiniquito['parametros']>();
    for (const { fechaDeFin } of relaciones) {
      if (!resultado.has(fechaDeFin)) resultado.set(fechaDeFin, await this.parametrosA(fechaDeFin));
    }
    return resultado;
  }

  private async parametrosA(fecha: string): Promise<DatosDeDescuentosDelFiniquito['parametros']> {
    const { cifras } = this.dependencias;
    const valor = async (clave: Parameters<Cifras['parametro']>[0]) => (await cifras.parametro(clave, fecha)).valor;
    return {
      embargoAlimentosMaxPct: await valor('embargo_alimentos_max_pct'),
      embargoComunMaxPct: await valor('embargo_comun_max_pct'),
      embargoAdicionalConAlimentosPct: await valor('embargo_adicional_con_alimentos_pct'),
      embargoTotalMaxConAlimentosPct: await valor('embargo_total_max_con_alimentos_pct'),
    };
  }

  /** Los descuentos de cada persona a su fecha de fin: lo descontado «en el mes» es el del mes en que terminó. */
  private async programados(
    planilla: PlanillaParaLeer,
    { relaciones, hoy }: { relaciones: readonly RelacionPorLiquidar[]; hoy: string },
  ): Promise<Map<string, DescuentoDeCalculo[]>> {
    const porFecha = new Map<string, string[]>();
    for (const { fechaDeFin, trabajadorId } of relaciones) {
      porFecha.set(fechaDeFin, [...(porFecha.get(fechaDeFin) ?? []), trabajadorId]);
    }
    const resultado = new Map<string, DescuentoDeCalculo[]>();
    for (const [fecha, ids] of porFecha) {
      const leidos = await this.dependencias.descuentos.de(
        { ...planilla, hasta: fecha },
        ids,
        hoy > fecha ? hoy : fecha,
      );
      for (const [trabajadorId, lista] of leidos) resultado.set(trabajadorId, lista);
    }
    return resultado;
  }

  /** El mínimo diario (centavos) de la actividad de cada relación y la circunscripción de su localidad; nulo si no se sabe. */
  private async minimos(relaciones: readonly RelacionPorLiquidar[]): Promise<Map<string, number | null>> {
    const codigos = await this.dependencias.localidades.codigos([...new Set(relaciones.map((r) => r.localidadId))]);
    const resultado = new Map<string, number | null>();
    for (const relacion of relaciones) {
      const departamento = codigos.get(relacion.localidadId) ?? null;
      resultado.set(relacion.relacionId, departamento === null ? null : await this.minimoDe(relacion, departamento));
    }
    return resultado;
  }

  private async minimoDe(relacion: RelacionPorLiquidar, departamento: string): Promise<number | null> {
    const { cifras } = this.dependencias;
    const circunscripcion = await cifras.circunscripcionDe(departamento, relacion.fechaDeFin);
    if (circunscripcion === null) return null;
    try {
      const salario = await cifras.salarioMinimo(
        relacion.actividad,
        circunscripcion.circunscripcion,
        relacion.fechaDeFin,
      );
      return aCentavos(salario.diario);
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }
}
