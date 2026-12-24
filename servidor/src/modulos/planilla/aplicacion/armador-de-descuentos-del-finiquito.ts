import type { OrdenParaMedir } from '../dominio/calculo/orden-para-medir.js';
import type { ConceptoDeCalculo, DescuentoDeCalculo } from '../dominio/calculo/entrada.js';
import { compararConElMinimo } from '../dominio/calculo/finiquito/minimo-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from '../dominio/calculo/finiquito/tipos-de-descuentos.js';
import type { MinimoDeLey } from '../dominio/salario-minimo.js';
import {
  minimosDeLasRelaciones,
  parametrosDeEmbargoA,
  parametrosDeLasRelaciones,
} from './cifras-de-descuentos-del-finiquito.js';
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
import { porTurnos } from './relaciones-por-turnos.js';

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
  /** El día del cálculo: el embargo que empieza hasta él se retiene aunque sea posterior a la fecha de fin. */
  hoy: string;
}

/** Lo que se lee una sola vez para todas las personas que se liquidan. */
interface ComunDeLasPersonas {
  hoy: string;
  programados: Map<string, DescuentoDeCalculo[]>;
  /** Las órdenes de embargo que cuentan al medir lo que está en disputa, por relación. */
  ordenes: Map<string, OrdenParaMedir[]>;
  minimos: Map<string, MinimoDeLey | null>;
  ventanas: Map<string, OrdinarioDeLaVentana>;
  /** Los topes de ley vigentes a la fecha de fin de cada persona, por esa fecha (§37.6). */
  parametros: Map<string, DatosDeDescuentosDelFiniquito['parametros']>;
  conceptoPorId: DatosDeDescuentosDelFiniquito['conceptoPorId'];
  politica: PoliticaDeDescuentosDelFiniquito;
}

/** Las órdenes que cuentan desde la fecha de fin de cada relación. */
async function ordenesDeLasRelaciones(
  lector: LectorDeDescuentosDeCalculo,
  planilla: PlanillaParaLeer,
  relaciones: readonly RelacionPorLiquidar[],
): Promise<Map<string, OrdenParaMedir[]>> {
  const resultado = new Map<string, OrdenParaMedir[]>();
  for (const { trabajadorId, relacionId, fechaDeFin } of relaciones) {
    const delCorte = { ...planilla, desde: fechaDeFin, hasta: fechaDeFin };
    const leidas = await lector.ordenesDeEmbargo(delCorte, [trabajadorId]);
    resultado.set(relacionId, leidas.get(trabajadorId) ?? []);
  }
  return resultado;
}

const descuentosDe = ({ programados, ordenes }: ComunDeLasPersonas, relacionId: string) => ({
  descuentos: programados.get(relacionId) ?? [],
  ordenesDeEmbargo: ordenes.get(relacionId) ?? [],
});

/** Si gana el mínimo o menos y si se pudo comparar: con salario diario equivalente por hora o a destajo (CT art. 96 a). */
function delSalario(relacion: RelacionPorLiquidar, minimo: MinimoDeLey | null, ventana: OrdinarioDeLaVentana | null) {
  const comparacion = compararConElMinimo(relacion, minimo, ventana);
  return { noSuperaElMinimo: comparacion === 'no_supera', salarioComparable: comparacion !== 'desconocido' };
}

/**
 * Arma, por persona, lo que el finiquito necesita para medir sus descuentos programados (§23.5, PL-8f): los descuentos con
 * su saldo y lo descontado en el mes de la fecha de fin, los topes de ley, el salario mínimo de su actividad y la política de
 * la empresa. Los descuentos se leen con el mismo lector del cálculo ordinario: el saldo no se calcula dos veces.
 */
export class ArmadorDeDescuentosDelFiniquito {
  constructor(private readonly dependencias: DependenciasDelArmadorDeDescuentos) {}

  /** Los datos de cada relación, por su id: una persona puede liquidar dos en la misma planilla. */
  async armar(
    planilla: PlanillaParaLeer,
    datos: DatosParaLosDescuentos,
  ): Promise<Map<string, DatosDeDescuentosDelFiniquito>> {
    const { relaciones, politica, catalogo } = datos;
    const programados = await this.programados(planilla, { relaciones, hoy: datos.hoy });
    const minimos = await minimosDeLasRelaciones(this.dependencias, relaciones);
    const parametros = await parametrosDeLasRelaciones(this.dependencias.cifras, relaciones);
    const ventanas = await this.ventanas(relaciones, politica.diasParaSalarioEquivalente);
    const conceptoPorId = new Map(catalogo.map((concepto) => [concepto.id, concepto]));
    const ordenes = await ordenesDeLasRelaciones(this.dependencias.descuentos, planilla, relaciones);
    const leido = { programados, ordenes, minimos, ventanas, parametros };
    const delasPersonas = { ...leido, hoy: datos.hoy, conceptoPorId, politica };
    const resultado = new Map<string, DatosDeDescuentosDelFiniquito>();
    for (const relacion of relaciones) {
      resultado.set(relacion.relacionId, await this.deLaRelacion(relacion, delasPersonas));
    }
    return resultado;
  }

  /** Lo de una persona: sus descuentos, su mínimo y la política con la autorización de su anticipo. */
  private async deLaRelacion(
    relacion: RelacionPorLiquidar,
    comun: ComunDeLasPersonas,
  ): Promise<DatosDeDescuentosDelFiniquito> {
    const minimo = comun.minimos.get(relacion.relacionId) ?? null;
    const { politica } = comun;
    return {
      ...descuentosDe(comun, relacion.relacionId),
      fechaDeFin: relacion.fechaDeFin,
      fechaDelCalculo: comun.hoy > relacion.fechaDeFin ? comun.hoy : relacion.fechaDeFin,
      conceptoPorId: comun.conceptoPorId,
      parametros:
        comun.parametros.get(relacion.fechaDeFin) ??
        (await parametrosDeEmbargoA(this.dependencias.cifras, relacion.fechaDeFin)),
      reglas: politica.embargos,
      minimoDiario: minimo?.diario ?? null,
      unidadDelSalario: relacion.unidadDelSalario,
      jornada: relacion.jornada,
      ...delSalario(relacion, minimo, comun.ventanas.get(relacion.relacionId) ?? null),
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

  /** Lo ordinario de la ventana de quienes no tienen un salario en su condición (a destajo o por tarea), por relación. */
  private async ventanas(
    relaciones: readonly RelacionPorLiquidar[],
    dias: number,
  ): Promise<Map<string, OrdinarioDeLaVentana>> {
    const resultado = new Map<string, OrdinarioDeLaVentana>();
    for (const turno of porTurnos(relaciones.filter(({ salarioBase }) => salarioBase === null))) {
      const leidas = await this.dependencias.ventanas.de(turno, dias);
      for (const { trabajadorId, relacionId } of turno) {
        const ventana = leidas.get(trabajadorId);
        if (ventana !== undefined) resultado.set(relacionId, ventana);
      }
    }
    return resultado;
  }

  /** Los descuentos que entran en cada relación; lo descontado «en el mes» es el del mes en que terminó. */
  private async programados(
    planilla: PlanillaParaLeer,
    { relaciones, hoy }: { relaciones: readonly RelacionPorLiquidar[]; hoy: string },
  ): Promise<Map<string, DescuentoDeCalculo[]>> {
    const porFecha = new Map<string, RelacionPorLiquidar[]>();
    for (const relacion of relaciones) {
      porFecha.set(relacion.fechaDeFin, [...(porFecha.get(relacion.fechaDeFin) ?? []), relacion]);
    }
    const resultado = new Map<string, DescuentoDeCalculo[]>();
    for (const [fechaDeFin, delDia] of porFecha) {
      const leidos = await this.dependencias.descuentos.de(
        { ...planilla, hasta: fechaDeFin },
        delDia.map(({ trabajadorId }) => trabajadorId),
        { fechaDeFin, notificadosHasta: hoy > fechaDeFin ? hoy : fechaDeFin },
      );
      for (const { trabajadorId, relacionId } of delDia) resultado.set(relacionId, leidos.get(trabajadorId) ?? []);
    }
    return resultado;
  }
}
