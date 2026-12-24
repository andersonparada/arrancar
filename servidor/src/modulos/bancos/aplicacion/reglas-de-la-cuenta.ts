import type { PeriodosContables } from '../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../dominio/centavos.js';
import {
  MesConciliado,
  MovimientoAntesDelSaldoInicial,
  SaldoInicialNoEsElPrimero,
  SaldoInicialRepetido,
  SaldoInsuficiente,
} from '../dominio/errores.js';
import {
  InversoDentroDeLaApertura,
  MovimientoAntesDeLaApertura,
  MovimientoAntesDeLaFechaDeInicio,
} from '../dominio/errores-de-apertura.js';
import { fechaDeCorte } from '../dominio/apertura.js';
import {
  InversoEnPeriodoContableCerrado,
  MovimientoEnPeriodoContableCerrado,
} from '../dominio/errores-de-contabilidad.js';
import { TIPO_TARJETA } from '../dominio/datos-de-tarjeta.js';
import type { CargaInicial } from './puertos/carga-inicial.js';
import type { ConsultasMovimientos, SaldoPrincipalDeLaCuenta } from './puertos/consultas-movimientos.js';
import type { PoliticaDeSobregiro } from './puertos/politica-de-sobregiro.js';

/** Lo que un registro, una corrección o una anulación hace en su cuenta. */
export interface CambioEnLaCuenta {
  cuentaBancariaId: string;
  /** El movimiento que se corrige: no cuenta al revisar el saldo inicial. */
  movimientoId?: string;
  /** Cómo queda el movimiento; una anulación no tiene fecha que revisar. */
  queda?: { fecha: string; saldoInicial: boolean };
  /** Todas las fechas que toca el cambio (la anterior y la nueva al corregir); se revisan contra el mes conciliado. */
  fechas: string[];
  /** Cuánto cambia el saldo, en centavos (negativo si baja). */
  diferencia: number;
}

interface Dependencias {
  consultas: ConsultasMovimientos;
  politicaDeSobregiro: PoliticaDeSobregiro;
  /** La fecha de inicio de la empresa: sin saldo inicial en la cuenta, nada nuevo se registra antes de ella. */
  cargaInicial: CargaInicial;
  /** Qué meses ya cerró Contabilidad; sin él (o sin Contabilidad) todo mes está abierto. */
  periodosContables?: PeriodosContables;
}

/**
 * Las reglas que cruzan los movimientos de una cuenta: el saldo inicial es único
 * y el primero por fecha, y sin sobregiro permitido el saldo no queda negativo.
 */
export class ReglasDeLaCuenta {
  constructor(private readonly dependencias: Dependencias) {}

  async revisar(operador: Operador, cambio: CambioEnLaCuenta): Promise<void> {
    if (cambio.queda) await this.revisarSaldoInicial(operador, cambio, cambio.queda);
    await this.revisarMesConciliado(cambio);
    await this.revisarSobregiro(operador, cambio);
  }

  /** El mes de la fecha ya cerró en Contabilidad: lo hecho en él no se deshace «como si nunca hubiera existido». */
  async periodoContableCerrado(operador: Operador, fecha: string): Promise<boolean> {
    const { periodosContables } = this.dependencias;
    return !!periodosContables && !(await periodosContables.estadoDe(operador, fecha)).abierta;
  }

  /** @throws MovimientoEnPeriodoContableCerrado si el mes de la fecha ya cerró en Contabilidad (se anula, no se elimina). */
  async exigirPeriodoContableAbierto(operador: Operador, fecha: string): Promise<void> {
    if (await this.periodoContableCerrado(operador, fecha)) throw new MovimientoEnPeriodoContableCerrado(fecha);
  }

  /** @throws InversoEnPeriodoContableCerrado si la fecha del inverso es de un mes que Contabilidad ya cerró. */
  async exigirInversoEnPeriodoAbierto(operador: Operador, fecha: string): Promise<void> {
    if (await this.periodoContableCerrado(operador, fecha)) throw new InversoEnPeriodoContableCerrado(fecha);
  }

  /**
   * El inverso de una partida de apertura que se anula es un hecho del período: su fecha es posterior al corte (el día
   * anterior a la fecha de inicio de la empresa).
   * @throws InversoDentroDeLaApertura
   */
  async revisarElInversoDeApertura(operador: Operador, fecha: string): Promise<void> {
    const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
    if (fechaDeInicio === null) return;
    const corte = fechaDeCorte(fechaDeInicio);
    if (fecha <= corte) throw new InversoDentroDeLaApertura(corte);
  }

  private async revisarSaldoInicial(
    operador: Operador,
    { cuentaBancariaId, movimientoId, fechas }: CambioEnLaCuenta,
    { fecha, saldoInicial }: { fecha: string; saldoInicial: boolean },
  ): Promise<void> {
    const { consultas } = this.dependencias;
    const principal = await consultas.saldoPrincipalDe(cuentaBancariaId, movimientoId);
    if (saldoInicial) return this.revisarElSaldoInicialNuevo({ cuentaBancariaId, movimientoId, fecha, principal });
    if (principal) return this.revisarContraElSaldoPrincipal(fecha, principal);
    await this.revisarLaFechaDeInicio(operador, fecha, movimientoId ? fechas[0] : undefined);
  }

  /** El saldo inicial es único y el primero por fecha. */
  private async revisarElSaldoInicialNuevo(datos: {
    cuentaBancariaId: string;
    movimientoId?: string;
    fecha: string;
    principal: SaldoPrincipalDeLaCuenta | null;
  }): Promise<void> {
    const { cuentaBancariaId, movimientoId, fecha, principal } = datos;
    if (
      principal ||
      (!movimientoId && (await this.dependencias.consultas.tieneCabeceraDeSaldoInicial(cuentaBancariaId)))
    )
      throw new SaldoInicialRepetido();
    const masAntigua = await this.dependencias.consultas.fechaMasAntigua(cuentaBancariaId, movimientoId);
    if (masAntigua && fecha > masAntigua) throw new SaldoInicialNoEsElPrimero();
  }

  /** Con saldo del banco: nada del corte para atrás (§5.2); con el global de antes: nada antes de su fecha. */
  private revisarContraElSaldoPrincipal(fecha: string, { parte, fecha: delSaldo }: SaldoPrincipalDeLaCuenta): void {
    if (parte === 'saldo_del_banco' && fecha <= delSaldo) throw new MovimientoAntesDeLaApertura(delSaldo);
    if (parte === 'saldo_global' && fecha < delSaldo) throw new MovimientoAntesDelSaldoInicial();
  }

  /**
   * Sin saldo inicial en la cuenta, un movimiento no puede quedar antes de la fecha de inicio de la empresa (P-6);
   * al corregir uno que ya estaba antes, la fecha se mueve libremente.
   */
  private async revisarLaFechaDeInicio(operador: Operador, fecha: string, anterior?: string): Promise<void> {
    const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
    if (fechaDeInicio === null || (anterior !== undefined && anterior < fechaDeInicio)) return;
    if (fecha < fechaDeInicio) throw new MovimientoAntesDeLaFechaDeInicio(fechaDeInicio);
  }

  /** Nada se toca con fecha en un mes ya conciliado (o antes) de la cuenta. */
  private async revisarMesConciliado({ cuentaBancariaId, fechas }: CambioEnLaCuenta): Promise<void> {
    const { consultas } = this.dependencias;
    const fechaConciliada = await consultas.conciliadaHasta(cuentaBancariaId);
    if (!fechaConciliada) return;
    if (fechas.some((fecha) => fecha <= fechaConciliada)) throw new MesConciliado(fechaConciliada);
  }

  /** Una tarjeta de crédito no tiene sobregiro: su saldo negativo es lo que se debe, y el límite solo avisa. */
  private async revisarSobregiro(operador: Operador, { cuentaBancariaId, diferencia }: CambioEnLaCuenta) {
    const { consultas, politicaDeSobregiro } = this.dependencias;
    if (diferencia >= 0 || (await consultas.perfilDe(cuentaBancariaId)).tipo === TIPO_TARJETA) return;
    if (await politicaDeSobregiro.permiteSobregiro(operador)) return;
    const saldoQueQueda = aCentavos(await consultas.saldoDe(cuentaBancariaId)) + diferencia;
    if (saldoQueQueda < 0) throw new SaldoInsuficiente(deCentavos(saldoQueQueda));
  }
}
