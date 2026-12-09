import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  cuadrarElDeposito,
  exigirFechaDelDeposito,
  exigirRecibosDepositables,
  MAXIMO_DE_RECIBOS_POR_DEPOSITO,
  type DepositoDeEfectivo,
} from '../../../dominio/cobros/deposito-de-efectivo.js';
import { DatoDeCobroFaltante, MontoDeCobroInvalido } from '../../../dominio/cobros/errores-de-cobros.js';
import { DepositoSinRecibos, ReciboNoDepositable } from '../../../dominio/cobros/errores-de-depositos.js';
import { datosDeDepositoDto, type DepositoConRecibosDto } from '../../dto/deposito-de-efectivo.dto.js';
import {
  RECURSO_DE_DEPOSITOS,
  type DependenciasDeDepositar,
} from '../../apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import { detalleDelDeposito } from '../../apoyo/depositos-de-efectivo/detalle-del-deposito.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/** Lo que llega de la pantalla o de la API; el dinero va como texto con dos decimales. */
export interface PeticionDeDeposito {
  cuentaBancariaId: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
  cobroIds: string[];
  /** Lo que se depositó de verdad (boleta del banco). */
  montoDepositado: string;
  /** Obligatorio si lo depositado no es la suma de los recibos. */
  motivoDeDiferencia?: string | undefined;
  /** La boleta o referencia del depósito. */
  referencia?: string | undefined;
}

/**
 * Deposita el efectivo cobrado directo (§24.8-E, decisión del 2026-12-02): elige uno o varios recibos directos en
 * efectivo pendientes, ordena a Bancos la nota de crédito del depósito y liga los recibos a ella. Lo depositado debe
 * cuadrar con la suma de los recibos o llevar el motivo de la diferencia. Los recibos se bloquean primero: dos personas
 * no pueden depositar el mismo. Todo en una transacción, con rastro en la auditoría.
 */
export class DepositarEfectivo extends CasoDeUsoConFuncion<PeticionDeDeposito, DepositoConRecibosDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeDepositar) {
    super(dependencias.guardia);
  }

  /**
   * @throws DepositoSinRecibos, ReciboNoDepositable, DiferenciaDeDepositoSinMotivo, MotivoDeDiferenciaSobrante,
   * FechaDeDepositoInvalida, MontoDeCobroInvalido, BancosNoDisponible y los errores de Bancos (cuenta inexistente…).
   */
  protected async correr(operador: Operador, pedido: PeticionDeDeposito): Promise<DepositoConRecibosDto> {
    exigirLaLista(pedido.cobroIds);
    const { reloj, depositos } = this.dependencias;
    const recibos = await depositos.bloquearRecibos(pedido.cobroIds);
    exigirRecibosDepositables(pedido.cobroIds, recibos);
    const hoy = await reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDelDeposito(fecha, recibos, hoy);
    const depositado = aCentavos(pedido.montoDepositado);
    if (depositado <= 0) throw new MontoDeCobroInvalido('Lo depositado debe ser mayor que cero.');
    const cuadre = cuadrarElDeposito(recibos, {
      montoDepositadoCentavos: depositado,
      motivoDeDiferencia: pedido.motivoDeDiferencia,
    });
    const deposito = await this.guardar(operador, { pedido, fecha, depositado, cuadre });
    return detalleDelDeposito(this.dependencias.lecturas, deposito.id);
  }

  private async guardar(operador: Operador, datos: DatosParaGuardar): Promise<DepositoDeEfectivo> {
    const { depositos, banco, auditoria } = this.dependencias;
    const { pedido, fecha, depositado } = datos;
    const id = crypto.randomUUID();
    const referencia = pedido.referencia?.trim() || null;
    const cuentaBancariaId = pedido.cuentaBancariaId;
    const { movimientoId } = await banco.registrar(operador, {
      depositoId: id,
      cuentaBancariaId,
      fecha,
      montoCentavos: depositado,
      referencia,
    });
    const deposito = depositoNuevo({ id, movimientoId, referencia }, datos);
    await depositos.agregar(deposito);
    const ligados = await depositos.ligarRecibos(id, pedido.cobroIds);
    if (ligados !== pedido.cobroIds.length) {
      throw new ReciboNoDepositable('otra persona ya depositó alguno de los recibos.');
    }
    const anterior = datosDeDepositoDto(deposito);
    await auditoria.registrar({ recurso: RECURSO_DE_DEPOSITOS, registroId: id, accion: 'crear', anterior });
    return deposito;
  }
}

interface DatosParaGuardar {
  pedido: PeticionDeDeposito;
  fecha: string;
  depositado: number;
  cuadre: ReturnType<typeof cuadrarElDeposito>;
}

function exigirLaLista(cobroIds: readonly string[]): void {
  if (cobroIds.length === 0) throw new DepositoSinRecibos();
  if (cobroIds.length > MAXIMO_DE_RECIBOS_POR_DEPOSITO) {
    throw new DatoDeCobroFaltante('cobroIds', `Un depósito admite hasta ${MAXIMO_DE_RECIBOS_POR_DEPOSITO} recibos.`);
  }
}

function depositoNuevo(
  { id, movimientoId, referencia }: { id: string; movimientoId: string; referencia: string | null },
  { pedido, fecha, depositado, cuadre }: DatosParaGuardar,
): DepositoDeEfectivo {
  return {
    id,
    cuentaBancariaId: pedido.cuentaBancariaId,
    movimientoId,
    fecha,
    totalDeRecibosCentavos: cuadre.totalDeRecibosCentavos,
    montoDepositadoCentavos: depositado,
    diferenciaCentavos: cuadre.diferenciaCentavos,
    motivoDeDiferencia: cuadre.motivoDeDiferencia,
    referencia,
    estado: 'vigente',
    cobroIds: pedido.cobroIds,
  };
}
