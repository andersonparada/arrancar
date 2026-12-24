import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  cuadrarElDeposito,
  exigirFechaDelDeposito,
  exigirRecibosDepositables,
  MAXIMO_DE_RECIBOS_POR_DEPOSITO,
  totalDelDeposito,
  type DepositoDeEfectivo,
  type ReciboPorDepositar,
} from '../../../dominio/cobros/deposito-de-efectivo.js';
import { DatoDeCobroFaltante, MontoDeCobroInvalido } from '../../../dominio/cobros/errores-de-cobros.js';
import { ReciboNoDepositable } from '../../../dominio/cobros/errores-de-depositos.js';
import { medirElDeposito } from '../../../dominio/cobros/tope-del-deposito.js';
import { datosDeDepositoDto, type DepositoConRecibosDto } from '../../dto/deposito-de-efectivo.dto.js';
import {
  RECURSO_DE_DEPOSITOS,
  type DependenciasDeDepositar,
} from '../../apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import { cifrasDelDeposito } from '../../apoyo/depositos-de-efectivo/cifras-del-deposito.js';
import { detalleDelDeposito } from '../../apoyo/depositos-de-efectivo/detalle-del-deposito.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/** Lo que llega de la pantalla o de la API; el dinero va como texto con dos decimales. */
export interface PeticionDeDeposito {
  cuentaBancariaId: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
  cobroIds: string[];
  /** De ventas de contado y otros movimientos, sin recibo; puede ser negativo. */
  montoSinRecibo?: string | undefined;
  /** Por qué pasa de lo guardado o por qué se anota tarde. */
  motivoDeExceso?: string | undefined;
  /** Lo que se depositó de verdad (boleta del banco). */
  montoDepositado: string;
  /** Obligatorio si lo depositado no es el total de recibos y sin recibo. */
  motivoDeDiferencia?: string | undefined;
  /** La boleta o referencia del depósito. */
  referencia?: string | undefined;
}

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
   * @throws DepositoSinRecibos, ReciboNoDepositable, SinReciboSobreElTope, SinReciboBajoElMinimo,
   * DepositoAnotadoSinMotivo, DiferenciaDeDepositoSinMotivo, MotivoDeDiferenciaSobrante, FechaDeDepositoInvalida,
   * MontoDeCobroInvalido, BancosNoDisponible y los errores de Bancos (cuenta inexistente…).
   */
  protected async correr(operador: Operador, pedido: PeticionDeDeposito): Promise<DepositoConRecibosDto> {
    exigirElTamanoDeLaLista(pedido.cobroIds);
    if (pedido.cobroIds.length) await this.dependencias.guardia.exigir('cartera');
    const recibos = await this.dependencias.depositos.bloquearRecibos(pedido.cobroIds);
    exigirRecibosDepositables(pedido.cobroIds, recibos);
    const calculado = await this.calcular(operador, pedido, recibos);
    const id = await this.guardar(operador, pedido, calculado);
    return detalleDelDeposito(this.dependencias.lecturas, id);
  }

  /** Cuadra y mide el depósito contra el dinero guardado, sin escribir nada. */
  private async calcular(operador: Operador, pedido: PeticionDeDeposito, recibos: ReciboPorDepositar[]) {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDelDeposito(fecha, recibos, hoy);
    const montoDepositadoCentavos = aCentavos(pedido.montoDepositado);
    if (montoDepositadoCentavos <= 0) throw new MontoDeCobroInvalido('Lo depositado debe ser mayor que cero.');
    const montoSinReciboCentavos = aCentavos(pedido.montoSinRecibo ?? '0');
    const totalCentavos = totalDelDeposito(recibos, montoSinReciboCentavos);
    const cifras = await cifrasDelDeposito(this.dependencias.dinero, fecha, hoy);
    const medida = medirElDeposito(cifras, {
      ...{ fecha, montoSinReciboCentavos, totalCentavos },
      motivo: pedido.motivoDeExceso,
    });
    const cuadre = cuadrarElDeposito(totalCentavos, {
      montoDepositadoCentavos,
      motivoDeDiferencia: pedido.motivoDeDiferencia,
    });
    const habiaSinReciboCentavos = cifras.restoDeSuFechaCentavos;
    return { fecha, montoDepositadoCentavos, montoSinReciboCentavos, habiaSinReciboCentavos, ...medida, ...cuadre };
  }

  private async guardar(operador: Operador, pedido: PeticionDeDeposito, calculado: Calculado): Promise<string> {
    const { depositos, banco, auditoria } = this.dependencias;
    const id = crypto.randomUUID();
    const referencia = pedido.referencia?.trim() || null;
    const cuentaBancariaId = pedido.cuentaBancariaId;
    const { fecha, montoDepositadoCentavos: montoCentavos } = calculado;
    const { movimientoId } = await banco.registrar(operador, {
      ...{ depositoId: id, cuentaBancariaId, fecha, montoCentavos, referencia },
    });
    const deposito: DepositoDeEfectivo = {
      ...{ id, cuentaBancariaId, movimientoId, referencia, ...calculado },
      estado: 'vigente',
      cobroIds: pedido.cobroIds,
    };
    await depositos.agregar(deposito);
    const ligados = pedido.cobroIds.length ? await depositos.ligarRecibos(id, pedido.cobroIds) : 0;
    if (ligados !== pedido.cobroIds.length) {
      throw new ReciboNoDepositable('otra persona ya depositó alguno de los recibos.');
    }
    const anterior = datosDeDepositoDto(deposito);
    await auditoria.registrar({ recurso: RECURSO_DE_DEPOSITOS, registroId: id, accion: 'crear', anterior });
    return id;
  }
}

type Calculado = Omit<
  DepositoDeEfectivo,
  'id' | 'cuentaBancariaId' | 'movimientoId' | 'referencia' | 'estado' | 'cobroIds'
>;

function exigirElTamanoDeLaLista(cobroIds: readonly string[]): void {
  if (cobroIds.length > MAXIMO_DE_RECIBOS_POR_DEPOSITO) {
    throw new DatoDeCobroFaltante('cobroIds', `Un depósito admite hasta ${MAXIMO_DE_RECIBOS_POR_DEPOSITO} recibos.`);
  }
}
