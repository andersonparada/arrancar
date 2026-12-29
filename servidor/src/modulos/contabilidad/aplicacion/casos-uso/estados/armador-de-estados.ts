import {
  armarBalanceGeneral,
  type BalanceGeneral,
  type ResultadosSinCerrar,
} from '../../../dominio/estados/balance-general.js';
import { armarEstadoDeResultados, type EstadoDeResultados } from '../../../dominio/estados/estado-de-resultados.js';
import { saldosPorRubro, type CuentaDeEstado } from '../../../dominio/estados/estado.js';
import {
  separarResultadoSinTrasladar,
  type ResultadoSeparado,
} from '../../../dominio/estados/resultado-sin-trasladar.js';
import {
  armarFlujoDeEfectivo,
  type FlujoDeEfectivo,
  type ResultadoDeLaApertura,
} from '../../../dominio/estados/flujo-de-efectivo.js';
import { diaAnterior, primerDiaDelEjercicio } from '../../../dominio/estados/fechas-de-estados.js';
import type { ConsultasDeEstados } from '../../puertos/puertos-de-estados.js';
import type { RangoDeFechas } from '../../puertos/puertos-de-reportes.js';

const suma = (cuentas: readonly CuentaDeEstado[], valores: ReadonlyMap<string, number>) =>
  cuentas.reduce((total, cuenta) => total + (valores.get(cuenta.id) ?? 0), 0);

const deResultados = (cuentas: readonly CuentaDeEstado[]) => cuentas.filter((cuenta) => cuenta.tipo === 'resultados');

/** El flujo de un rango con lo que tenían las cuentas de efectivo al empezar y al terminar. */
export interface FlujoConEfectivo {
  flujo: FlujoDeEfectivo;
  efectivoAlInicioCentavos: number;
  efectivoAlFinalCentavos: number;
}

/** Arma los estados financieros de un corte o de un rango con las consultas de saldos. */
export class ArmadorDeEstados {
  constructor(private readonly consultas: ConsultasDeEstados) {}

  /**
   * Lo que las cuentas de resultados no han llevado al patrimonio al corte: lo del ejercicio del corte y lo de los
   * ejercicios anteriores sin cerrar. Lo del ejercicio es su resultado sin la partida de cierre menos lo que esa partida
   * llevó a «Resultado del ejercicio»: ella salda también lo de años anteriores (cierre anual §5.3, caso C).
   */
  async resultadosSinCerrar(datos: {
    cuentas: readonly CuentaDeEstado[];
    saldos: ReadonlyMap<string, number>;
    corte: string;
  }): Promise<ResultadosSinCerrar> {
    const { cuentas, saldos, corte } = datos;
    const rango = { desde: primerDiaDelEjercicio(Number(corte.slice(0, 4))), hasta: corte };
    const sinCierre = await this.consultas.movimientosDelRango(rango, { incluirCierre: false, incluirApertura: true });
    const delCierre = await this.llevadoPorElCierre(rango);
    const alResultado = cuentas.filter((cuenta) => cuenta.rubro === 'resultado_del_ejercicio');
    const delEjercicio = suma(deResultados(cuentas), sinCierre) - suma(alResultado, delCierre);
    const acumulado = suma(deResultados(cuentas), saldos);
    return { delEjercicioCentavos: -delEjercicio, deEjerciciosAnterioresCentavos: -(acumulado - delEjercicio) };
  }

  /** Debe − Haber por cuenta de las partidas de cierre del rango. */
  private async llevadoPorElCierre(rango: RangoDeFechas): Promise<ReadonlyMap<string, number>> {
    const conCierre = await this.consultas.saldosLlevadosAlResultado(rango, { conCierre: true });
    const apertura = await this.consultas.saldosLlevadosAlResultado(rango, { conCierre: false });
    for (const [id, valor] of apertura) conCierre.set(id, (conCierre.get(id) ?? 0) - valor);
    return conCierre;
  }

  async balanceAl(corte: string, cuentas: readonly CuentaDeEstado[]): Promise<BalanceGeneral> {
    const saldos = await this.consultas.saldosAFecha(corte);
    const resultados = await this.resultadosSinCerrar({ cuentas, saldos, corte });
    const separado = await this.separarDelEjercicio({ cuentas, saldos, corte });
    return armarBalanceGeneral({
      saldos: saldosPorRubro(cuentas, separado.saldos),
      resultados: { ...resultados, sinTrasladarCentavos: separado.sinTrasladarCentavos },
    });
  }

  /**
   * Deja en «Resultado del ejercicio» solo lo del año del corte (cierre anual §6.1). Una empresa sin ningún cierre hasta
   * entonces se lee tal como está. `aperturaDelRango` suma lo que una apertura del rango carga en esa cuenta (H6).
   */
  async separarDelEjercicio(datos: {
    cuentas: readonly CuentaDeEstado[];
    saldos: ReadonlyMap<string, number>;
    corte: string;
    aperturaDelRango?: RangoDeFechas;
  }): Promise<ResultadoSeparado> {
    const { cuentas, saldos, corte, aperturaDelRango } = datos;
    if (!(await this.consultas.hayCierreHasta(aperturaDelRango?.hasta ?? corte))) {
      return { saldos, sinTrasladarCentavos: 0 };
    }
    const anio = { desde: primerDiaDelEjercicio(Number(corte.slice(0, 4))), hasta: corte };
    const delAnio = await this.consultas.saldosLlevadosAlResultado(anio, { conCierre: true });
    if (aperturaDelRango) {
      const apertura = await this.consultas.saldosLlevadosAlResultado(aperturaDelRango, { conCierre: false });
      for (const [id, valor] of apertura) delAnio.set(id, (delAnio.get(id) ?? 0) + valor);
    }
    return separarResultadoSinTrasladar({ cuentas, saldos, delAnio });
  }

  /**
   * El balance con que arranca un rango: lo anterior a `desde` y las aperturas del rango, que son saldo inicial. Los
   * resultados que trae una apertura dentro del ejercicio son del ejercicio en curso (NIIF Pymes 6.3 c): no son
   * saldo inicial de resultados, así que solo se miden con lo contabilizado antes de `desde`.
   */
  async balanceAlInicio(rango: RangoDeFechas, cuentas: readonly CuentaDeEstado[]): Promise<BalanceGeneral> {
    const saldos = await this.consultas.saldosAlInicio(rango);
    const corte = diaAnterior(rango.desde);
    const resultados = await this.resultadosSinCerrar({ cuentas, saldos: await this.saldosParaElInicio(rango), corte });
    const separado = await this.separarDelEjercicio({ cuentas, saldos, corte, aperturaDelRango: rango });
    return armarBalanceGeneral({
      saldos: saldosPorRubro(cuentas, separado.saldos),
      resultados: { ...resultados, sinTrasladarCentavos: separado.sinTrasladarCentavos },
    });
  }

  /**
   * Lo contabilizado hasta el día anterior a `desde` más, si `desde` es el 1 de enero, la apertura de ese día, cuyos
   * resultados son de ejercicios anteriores.
   */
  private async saldosParaElInicio(rango: RangoDeFechas): Promise<ReadonlyMap<string, number>> {
    const previos = await this.consultas.saldosAFecha(diaAnterior(rango.desde));
    if (!rango.desde.endsWith('-01-01')) return previos;
    const apertura = await this.consultas.saldosDeLaAperturaDelDia(rango.desde);
    const total = new Map(previos);
    for (const [id, valor] of apertura) total.set(id, (total.get(id) ?? 0) + valor);
    return total;
  }

  async resultadosDelRango(rango: RangoDeFechas, cuentas: readonly CuentaDeEstado[]): Promise<EstadoDeResultados> {
    const movimientos = await this.consultas.movimientosDelRango(rango, {
      incluirCierre: false,
      incluirApertura: true,
    });
    return armarEstadoDeResultados(saldosPorRubro(deResultados(cuentas), movimientos));
  }

  async flujoDelRango(
    rango: RangoDeFechas,
    cuentas: readonly CuentaDeEstado[],
    apertura: ResultadoDeLaApertura | null = null,
  ): Promise<FlujoConEfectivo> {
    const movimientos = await this.consultas.movimientosDelRango(rango, {
      incluirCierre: false,
      incluirApertura: false,
      omitirSoloPatrimonio: true,
    });
    const deEfectivo = cuentas.filter((c) => c.tipo === 'balance' && c.claseDeFlujo === 'efectivo');
    const alInicio = await this.consultas.saldosAlInicio(rango);
    const alFinal = await this.consultas.saldosAFecha(rango.hasta);
    return {
      flujo: armarFlujoDeEfectivo({ cuentas, movimientos, apertura }),
      efectivoAlInicioCentavos: suma(deEfectivo, alInicio),
      efectivoAlFinalCentavos: suma(deEfectivo, alFinal),
    };
  }
}
