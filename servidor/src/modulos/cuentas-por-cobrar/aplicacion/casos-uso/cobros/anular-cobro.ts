import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { exigirCobroAnulable } from '../../../dominio/cobros/anulacion.js';
import { ACCION_DE_ANULAR_DIRECTO, hashDeAnulacionDeCobro } from '../../../dominio/devolucion.js';
import { AnulacionDirectaSinSegundaPersona } from '../../../dominio/errores-de-saldos.js';
import { CobroAnulado } from '../../../dominio/eventos-de-saldo.js';
import type { CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import { DeshacerElCobro } from '../../apoyo/cobros/deshacer-el-cobro.js';
import type { DependenciasDeAnularCobro } from '../../apoyo/cobros/dependencias-de-anulacion.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeAnulacionDeCobro {
  cobroId: string;
  motivo: string;
  /** Solo en un cobro directo: la autorización de la segunda persona. */
  autorizacionId?: string | undefined;
  /** Si quien anula tiene `cuentas-por-cobrar.pagos.anular-turno-cerrado`. */
  puedeAnularDelPasado: boolean;
}

/**
 * Anula un cobro (§8.4 de cartera): el dinero y todo lo que hizo se deshacen en una sola transacción. No se anula si es
 * de la caja, si su efectivo ya se depositó o si de su saldo a favor ya se devolvió algo; un cobro directo pide segunda
 * persona (§24.8-M). Queda anulado con su motivo y en la auditoría; nunca se borra.
 */
export class AnularCobro extends CasoDeUsoConFuncion<PeticionDeAnulacionDeCobro, CobroConDetalleDto> {
  readonly requisito = requiere('cartera');

  private readonly deshacer: DeshacerElCobro;

  constructor(private readonly dependencias: DependenciasDeAnularCobro) {
    super(dependencias.guardia);
    this.deshacer = new DeshacerElCobro(dependencias);
  }

  /**
   * @throws MotivoInvalido, RecursoNoEncontrado, CobroNoVigente, CobroDeCaja, CobroNoSeAnulaAqui, CobroDepositado,
   * CobroConDevoluciones, AnulacionDeUnDiaAnterior, AnulacionDirectaSinSegundaPersona, BancosNoDisponible
   */
  protected async correr(operador: Operador, pedido: PeticionDeAnulacionDeCobro): Promise<CobroConDetalleDto> {
    const motivo = motivoValido(pedido.motivo);
    const fecha = await this.dependencias.reloj.hoy(operador);
    const cobro = await this.anulable(pedido, fecha);
    const autorizacionId = await this.exigirSegundaPersona(operador, cobro, pedido.autorizacionId);
    const colgado = await this.deshacer.cargar(cobro.id);
    const eventos = await this.deshacer.ejecutar(operador, { cobro, motivo, fecha, autorizacionId }, colgado);
    await this.dependencias.publicadorEventos.publicar([evento(operador, cobro, fecha), ...eventos]);
    return detalleDelCobro(this.dependencias.lecturas, cobro.id);
  }

  private async anulable(pedido: PeticionDeAnulacionDeCobro, hoy: string): Promise<CobroConSaldo> {
    const { saldos, devoluciones } = this.dependencias;
    const cobro = await saldos.bloquear(pedido.cobroId);
    if (!cobro) throw new RecursoNoEncontrado('El cobro');
    const tieneDevoluciones = await devoluciones.tieneVigentesDelCobro(cobro.id);
    exigirCobroAnulable(cobro, { tieneDevoluciones, hoy, puedeAnularDelPasado: pedido.puedeAnularDelPasado });
    return cobro;
  }

  private async exigirSegundaPersona(
    operador: Operador,
    cobro: CobroConSaldo,
    autorizacionId: string | undefined,
  ): Promise<string | null> {
    if (cobro.forma !== 'directo') return null;
    const consumida =
      autorizacionId !== undefined &&
      (await this.dependencias.autorizaciones.consumir(operador, {
        autorizacionId,
        accion: ACCION_DE_ANULAR_DIRECTO,
        hash: hashDeAnulacionDeCobro(cobro.id),
      }));
    if (!consumida) throw new AnulacionDirectaSinSegundaPersona();
    return autorizacionId;
  }
}

const evento = (operador: Operador, cobro: CobroConSaldo, fechaDeAnulacion: string): CobroAnulado =>
  new CobroAnulado({
    cobroId: cobro.id,
    empresaId: operador.empresaId,
    clienteId: cobro.clienteId,
    montoCentavos: cobro.montoCentavos,
    fechaDeAnulacion,
  });
