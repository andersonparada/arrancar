import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { exigirCobroAnulable } from '../../../dominio/cobros/anulacion.js';
import { ACCION_DE_ANULAR_DIRECTO, hashDeAnulacionDeCobro } from '../../../dominio/devolucion.js';
import { AnulacionDirectaSinSegundaPersona } from '../../../dominio/errores-de-saldos.js';
import type { CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import { bloquearCargosDe } from '../../apoyo/cobros/candados-del-recibo.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { deshacerYAvisar } from '../../apoyo/cobros/anular-un-recibo.js';
import type { DependenciasDeAnularCobro } from '../../apoyo/cobros/dependencias-de-anulacion.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { bajandoElDinero, CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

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
  readonly requisito = bajandoElDinero(requiere('cartera'));

  constructor(private readonly dependencias: DependenciasDeAnularCobro) {
    super(dependencias.guardia);
  }

  /**
   * @throws MotivoInvalido, RecursoNoEncontrado, CobroNoVigente, CobroDeCaja, CobroNoSeAnulaAqui, CobroDepositado,
   * CobroConDevoluciones, AnulacionDeUnDiaAnterior, AnulacionDirectaSinSegundaPersona, BancosNoDisponible,
   * FechaAnteriorAlInicio
   */
  protected async correr(operador: Operador, pedido: PeticionDeAnulacionDeCobro): Promise<CobroConDetalleDto> {
    const motivo = motivoValido(pedido.motivo);
    const fecha = await this.dependencias.reloj.hoy(operador);
    const cobro = await this.anulable(pedido, fecha);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha: fecha, reabreSaldo: true });
    // Los cargos se bloquean antes de leer lo que cuelga de ellos, como al anular un ajuste.
    await bloquearCargosDe(this.dependencias, [cobro.id]);
    const autorizacionId = await this.exigirSegundaPersona(operador, cobro, pedido.autorizacionId);
    const anulacion = { cobro, motivo, fecha, autorizacionId };
    const eventos = await deshacerYAvisar(this.dependencias, operador, anulacion);
    await this.dependencias.publicadorEventos.publicar(eventos);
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
