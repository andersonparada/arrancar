import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  cuadrarElDeposito,
  exigirFechaDelDeposito,
  exigirRecibosDepositables,
  totalDelDeposito,
  type ReciboPorDepositar,
} from '../../../dominio/cobros/deposito-de-efectivo.js';
import { avisosDelDepositoNuevo, exigirSinFaltantePosterior } from '../../../dominio/conteos/papeles-atrasados.js';
import { MontoDeCobroInvalido } from '../../../dominio/cobros/errores-de-cobros.js';
import { medirElDeposito } from '../../../dominio/cobros/tope-del-deposito.js';
import type { DepositoConRecibosDto } from '../../dto/deposito-de-efectivo.dto.js';
import type { DependenciasDeDepositar } from '../../apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import {
  exigirElTamanoDeLaLista,
  registrarElDeposito,
  type PeticionDeDeposito,
} from '../../apoyo/depositos-de-efectivo/registrar-el-deposito.js';
import { cifrasDelDeposito } from '../../apoyo/depositos-de-efectivo/cifras-del-deposito.js';
import { detalleDelDeposito } from '../../apoyo/depositos-de-efectivo/detalle-del-deposito.js';
export type { PeticionDeDeposito };
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * Deposita el efectivo cobrado sin caja (§24.8-E y CXC-DG-A): los recibos marcados más lo de ventas de contado y otros
 * movimientos, en una sola nota de crédito de Bancos. Lo sin recibo no pasa del tope de su fecha; lo depositado debe
 * cuadrar con el total o llevar el motivo de la diferencia. Con el candado del dinero guardado y los recibos bloqueados:
 * nadie deposita dos veces lo mismo. Todo en una transacción, con rastro en la auditoría.
 */
export class DepositarEfectivo extends CasoDeUsoConFuncion<PeticionDeDeposito, DepositoConRecibosDto> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Solo pide Cartera si lleva recibos'));

  constructor(private readonly dependencias: DependenciasDeDepositar) {
    super(dependencias.guardia);
  }

  /**
   * @throws DepositoSinRecibos, ReciboNoDepositable, SinReciboSobreElTope, SinReciboBajoElMinimo, ReciboDeSobra,
   * DepositoAnotadoSinMotivo, DiferenciaDeDepositoSinMotivo, MotivoDeDiferenciaSobrante, FechaDeDepositoInvalida,
   * MontoDeCobroInvalido, BancosNoDisponible y los errores de Bancos (cuenta inexistente…).
   */
  protected async correr(operador: Operador, pedido: PeticionDeDeposito): Promise<DepositoConRecibosDto> {
    exigirElTamanoDeLaLista(pedido.cobroIds);
    if (pedido.cobroIds.length) await this.dependencias.guardia.exigir('cartera');
    const recibos = await this.dependencias.depositos.bloquearRecibos(pedido.cobroIds);
    exigirRecibosDepositables(pedido.cobroIds, recibos);
    const calculado = await this.calcular(operador, pedido, recibos);
    const ajustes = await this.dependencias.ajustesDeConteo.desde(calculado.fecha);
    const avisos = avisosDelDepositoNuevo(calculado.fecha, ajustes);
    const id = await registrarElDeposito(this.dependencias, operador, { pedido, calculado });
    return { ...(await detalleDelDeposito(this.dependencias.lecturas, id)), avisos };
  }

  /** Cuadra y mide el depósito contra el dinero guardado, sin escribir nada. */
  private async calcular(operador: Operador, pedido: PeticionDeDeposito, recibos: ReciboPorDepositar[]) {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDelDeposito(fecha, recibos, hoy);
    exigirSinFaltantePosterior(fecha, await this.dependencias.ajustesDeConteo.desde(fecha));
    const montoDepositadoCentavos = aCentavos(pedido.montoDepositado);
    if (montoDepositadoCentavos <= 0) throw new MontoDeCobroInvalido('Lo depositado debe ser mayor que cero.');
    const montoSinReciboCentavos = aCentavos(pedido.montoSinRecibo ?? '0');
    const totalCentavos = totalDelDeposito(recibos, montoSinReciboCentavos);
    const cifras = await cifrasDelDeposito(this.dependencias.dinero, fecha, hoy);
    const medida = medirElDeposito(cifras, {
      ...{ fecha, montoSinReciboCentavos, totalCentavos, recibos },
      motivo: pedido.motivoDeExceso,
    });
    const cuadre = cuadrarElDeposito(totalCentavos, {
      montoDepositadoCentavos,
      motivoDeDiferencia: pedido.motivoDeDiferencia,
    });
    const habiaSinReciboCentavos = cifras.restoDeSuFechaCentavos;
    return { fecha, montoDepositadoCentavos, montoSinReciboCentavos, habiaSinReciboCentavos, ...medida, ...cuadre };
  }
}
