import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { exigirLineasValidas } from '../../../dominio/aplicacion-de-abono.js';
import type { PagoEnCajaDto, PeticionDePagoEnCaja } from '../../dto/pago-en-caja.dto.js';
import { PagoYaRegistradoConOtrosDatos } from '../../errores-de-pagos-en-caja.js';
import { ClaveYaGuardada } from '../../errores-de-ventas.js';
import { huellaDelPago } from '../../apoyo/pagos-en-caja/huella-del-pago.js';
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
   * Si otra transacción ganó la carrera (doble toque), la de esta se deshace entera, con sus números, y se responde lo
   * que la otra guardó.
   * @throws FuncionNoDisponible si la empresa no tiene encendida la cartera o la caja.
   * @throws RecursoNoEncontrado, TurnoNoAbierto, CargoNoDisponible, AplicacionMayorQueElSaldo,
   * ClaseDelSaldoObligatoria, PagoYaRegistradoConOtrosDatos y las reglas de anticipos y del medio.
   */
  override async ejecutar(operador: Operador, pedido: PeticionDePagoEnCaja): Promise<PagoEnCajaDto> {
    try {
      return await super.ejecutar(operador, pedido);
    } catch (error) {
      if (!(error instanceof ClaveYaGuardada || error instanceof ErrorEsperado)) throw error;
      const previo = await this.enOtraTransaccion(operador, pedido);
      if (previo) return previo;
      throw error instanceof ClaveYaGuardada ? new PagoYaRegistradoConOtrosDatos() : error;
    }
  }

  protected async correr(operador: Operador, pedido: PeticionDePagoEnCaja): Promise<PagoEnCajaDto> {
    const repetido = await this.yaRegistrado(operador, pedido);
    if (repetido) return repetido;
    const lineas = lineasEnCentavos(pedido);
    exigirLineasValidas(lineas);
    const cargos = await this.revisor.bloquearCargos(pedido.clienteId, lineas);
    const revisado = await this.revisor.revisar(operador, pedido, cargos);
    const cobroIds = await this.grabador.grabar(operador, { pedido, revisado });
    const recibos = await recibosDe(
      this.dependencias.lecturas,
      cobroIds.map((cobroId) => ({ cobroId })),
    );
    return { recibos, avisos: revisado.avisos };
  }

  private enOtraTransaccion(operador: Operador, pedido: PeticionDePagoEnCaja): Promise<PagoEnCajaDto | null> {
    return this.dependencias.guardia.ejecutar(operador, this.requisito, () => this.yaRegistrado(operador, pedido));
  }

  /** @throws PagoYaRegistradoConOtrosDatos si la clave ya se usó con otro contenido o por otra persona. */
  private async yaRegistrado(operador: Operador, pedido: PeticionDePagoEnCaja): Promise<PagoEnCajaDto | null> {
    const { pagos, lecturas } = this.dependencias;
    const previo = await pagos.delPagoConClave(pedido.claveDeIdempotencia);
    if (!previo) return null;
    if (previo.registradoPor !== operador.usuarioId || previo.hashDelContenido !== huellaDelPago(pedido)) {
      throw new PagoYaRegistradoConOtrosDatos();
    }
    return { recibos: await recibosDe(lecturas, previo.recibos), avisos: [] };
  }
}
