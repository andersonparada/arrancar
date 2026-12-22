import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { exigirLineasValidas } from '../../../dominio/aplicacion-de-abono.js';
import { PagoRepetidoDistinto } from '../../../dominio/cobros/errores-de-pagos-en-caja.js';
import type { PagoEnCajaDto, PeticionDePagoEnCaja } from '../../dto/pago-en-caja.dto.js';
import { lineasEnCentavos } from '../../apoyo/cobros/peticion-de-cobro.js';
import type { DependenciasDePagoEnCaja } from '../../apoyo/pagos-en-caja/dependencias-de-pagos-en-caja.js';
import { GrabadorDelPago } from '../../apoyo/pagos-en-caja/grabador-del-pago.js';
import { recibosDe } from '../../apoyo/pagos-en-caja/recibos-del-pago.js';
import { RevisorDelPago } from '../../apoyo/pagos-en-caja/revisor-del-pago.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/**
 * Registra el pago que un cliente entrega en la caja (§6.3): abona sus cargos (lo que sobra queda a favor), entra al
 * turno abierto y sale con su recibo; si abona documentos fiscales y comprobantes de control salen **dos** recibos
 * unidos por el grupo de pago. Todo o nada, en una sola transacción. Con la misma clave no se registra dos veces.
 */
export class RegistrarPagoEnCaja extends CasoDeUsoConFuncion<PeticionDePagoEnCaja, PagoEnCajaDto> {
  readonly requisito = requiere('cartera');

  private readonly revisor: RevisorDelPago;
  private readonly grabador: GrabadorDelPago;

  constructor(private readonly dependencias: DependenciasDePagoEnCaja) {
    super(dependencias.guardia);
    this.revisor = new RevisorDelPago(dependencias);
    this.grabador = new GrabadorDelPago(dependencias);
  }

  /**
   * @throws FuncionNoDisponible si la empresa no tiene encendida la cartera o la caja.
   * @throws RecursoNoEncontrado, TurnoNoAbierto, CargoNoDisponible, AplicacionMayorQueElSaldo,
   * ClaseDelSaldoObligatoria, PagoRepetidoDistinto y las reglas de anticipos y del medio.
   */
  protected async correr(operador: Operador, pedido: PeticionDePagoEnCaja): Promise<PagoEnCajaDto> {
    const lineas = lineasEnCentavos(pedido);
    exigirLineasValidas(lineas);
    const cargos = await this.revisor.bloquearCargos(pedido.clienteId, lineas);
    // Después de bloquear los cargos: el segundo de dos toques simultáneos ya ve el pago del primero.
    const repetido = await this.yaRegistrado(pedido);
    if (repetido) return repetido;
    const revisado = await this.revisor.revisar(operador, pedido, cargos);
    const cobroIds = await this.grabador.grabar(operador, { pedido, revisado });
    const recibos = await recibosDe(
      this.dependencias.lecturas,
      cobroIds.map((cobroId) => ({ cobroId })),
    );
    return { recibos, avisos: revisado.avisos };
  }

  /** @throws PagoRepetidoDistinto si la clave ya se usó con otro cliente u otro monto. */
  private async yaRegistrado(pedido: PeticionDePagoEnCaja): Promise<PagoEnCajaDto | null> {
    const { pagos, lecturas } = this.dependencias;
    const previos = await pagos.delPagoConClave(pedido.claveDeIdempotencia);
    if (previos.length === 0) return null;
    const total = previos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
    if (previos[0]!.clienteId !== pedido.clienteId || total !== aCentavos(pedido.monto)) {
      throw new PagoRepetidoDistinto();
    }
    return { recibos: await recibosDe(lecturas, previos), avisos: [] };
  }
}
