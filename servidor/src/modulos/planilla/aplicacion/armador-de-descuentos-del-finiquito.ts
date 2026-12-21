import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import type { ConceptoDeCalculo, DescuentoDeCalculo } from '../dominio/calculo/entrada.js';
import { salarioNoSuperaElMinimo } from '../dominio/calculo/finiquito/minimo-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from '../dominio/calculo/finiquito/tipos-de-descuentos.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { LectorDeDescuentosDeCalculo, PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type {
  LectorDeAutorizacionDeAnticipos,
  LectorDeDepartamentosDeLocalidades,
  PoliticaDeDescuentosDelFiniquito,
} from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

export interface DependenciasDelArmadorDeDescuentos {
  descuentos: LectorDeDescuentosDeCalculo;
  cifras: Pick<LectorDeCifras, 'parametro' | 'circunscripcionDe' | 'salarioMinimo'>;
  localidades: LectorDeDepartamentosDeLocalidades;
  autorizaciones: LectorDeAutorizacionDeAnticipos;
}

/** Lo que se necesita para armar los descuentos de las relaciones que se liquidan. */
export interface DatosParaLosDescuentos {
  relaciones: readonly RelacionPorLiquidar[];
  politica: PoliticaDeDescuentosDelFiniquito;
  catalogo: readonly ConceptoDeCalculo[];
}

type Cifras = DependenciasDelArmadorDeDescuentos['cifras'];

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
    const programados = await this.programados(planilla, relaciones);
    const minimos = await this.minimos(relaciones);
    const parametros = await this.parametros(planilla.hasta);
    const conceptoPorId = new Map(catalogo.map((concepto) => [concepto.id, concepto]));
    const delasPersonas = { programados, minimos, parametros, conceptoPorId, politica };
    const resultado = new Map<string, DatosDeDescuentosDelFiniquito>();
    for (const relacion of relaciones) {
      resultado.set(relacion.trabajadorId, await this.deLaRelacion(relacion, delasPersonas));
    }
    return resultado;
  }

  /** Lo de una persona: sus descuentos, su mínimo y la política con la autorización de su anticipo. */
  private async deLaRelacion(
    relacion: RelacionPorLiquidar,
    comun: {
      programados: Map<string, DescuentoDeCalculo[]>;
      minimos: Map<string, number | null>;
      parametros: DatosDeDescuentosDelFiniquito['parametros'];
      conceptoPorId: DatosDeDescuentosDelFiniquito['conceptoPorId'];
      politica: PoliticaDeDescuentosDelFiniquito;
    },
  ): Promise<DatosDeDescuentosDelFiniquito> {
    const minimoDiario = comun.minimos.get(relacion.relacionId) ?? null;
    const { politica } = comun;
    return {
      descuentos: comun.programados.get(relacion.trabajadorId) ?? [],
      fechaDeFin: relacion.fechaDeFin,
      conceptoPorId: comun.conceptoPorId,
      parametros: comun.parametros,
      reglas: politica.embargos,
      minimoDiario,
      noSuperaElMinimo: salarioNoSuperaElMinimo(relacion, minimoDiario),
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

  /** Los topes de ley de los embargos vigentes a la fecha de la planilla. */
  private async parametros(fecha: string): Promise<DatosDeDescuentosDelFiniquito['parametros']> {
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
    relaciones: readonly RelacionPorLiquidar[],
  ): Promise<Map<string, DescuentoDeCalculo[]>> {
    const porFecha = new Map<string, string[]>();
    for (const { fechaDeFin, trabajadorId } of relaciones) {
      porFecha.set(fechaDeFin, [...(porFecha.get(fechaDeFin) ?? []), trabajadorId]);
    }
    const resultado = new Map<string, DescuentoDeCalculo[]>();
    for (const [fecha, ids] of porFecha) {
      const leidos = await this.dependencias.descuentos.de({ ...planilla, hasta: fecha }, ids);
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
