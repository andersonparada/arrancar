import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MovimientoSinTransito } from '../../../dominio/errores-de-movimientos.js';
import { PERMISO_DE_CONFIRMAR } from '../../../dominio/reglas-de-movimientos.js';
import type { Turno } from '../../../dominio/turno.js';
import type { MovimientoDeCajaDto, SolicitudDeConfirmacion } from '../../dto/movimiento.dto.js';
import { notaDeBancosDelDeposito } from '../../apoyo/movimientos/nota-de-bancos-del-deposito.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';
import { exigirPermiso } from '../../exigir-permiso.js';
import type { DependenciasDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import {
  cargarParaResolver,
  exigirOtraPersona,
  ingresoPorTransito,
  type MovimientoPorResolver,
} from '../../apoyo/movimientos/transito-de-movimientos.js';
import {
  exigirTrasladoSiSeAmplio,
  operadorQueVeElTraslado,
  turnoQueRecibeElTraslado,
} from '../../apoyo/movimientos/receptor-de-traslado.js';

/** Qué movimiento se confirma y, si es un traslado, a qué turno entra el dinero. */
export interface PeticionDeConfirmar {
  movimientoId: string;
  solicitud: SolicitudDeConfirmacion;
}

export class ConfirmarMovimiento extends CasoDeUsoConFuncion<PeticionDeConfirmar, MovimientoDeCajaDto, Operador> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeMovimientos) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(
    operador: Operador,
    { movimientoId, solicitud }: PeticionDeConfirmar,
  ): Promise<Operador> {
    return operadorQueVeElTraslado(this.dependencias, operador, {
      movimientoId,
      turnoDestinoId: solicitud.turnoDestinoId,
    });
  }

  protected override contextoDe(_operador: Operador, quien: Operador): Operador {
    return quien;
  }

  /**
   * Confirma un depósito (permiso `movimientos.confirmar`): con Bancos activo, registrando la nota de crédito en la cuenta
   * indicada o ligando una nota que ya existe (VCJ-10); solo en una cuenta sin Bancos con la caja encendida desde antes de
   * que la caja exigiera Bancos lo confirma otra persona sin nota. O acepta un traslado: lo acepta solo el
   * responsable del turno abierto que recibe, que indica su turno y el dinero entra a él como un ingreso ligado al
   * traslado. Otra persona distinta de quien lo registró, salvo en un negocio de una sola.
   * @throws RecursoNoEncontrado si el movimiento o el turno no existen o el operador no los ve.
   * @throws FuncionNoDisponible si la empresa no tiene encendida la caja.
   * @throws AccesoDenegado, DepositoSeConfirmaEnBancos, NotaDeBancosNoSirve, DatosDeBancosContradictorios, BancosNoDisponible, MovimientoYaConfirmado, MovimientoSinTransito, TurnoNoAbierto, TrasladoALaMismaCaja.
   * @throws AutoaprobacionNoPermitida si lo registró quien intenta confirmarlo y hay otra persona que puede hacerlo.
   */
  protected async correr(
    operador: Operador,
    { movimientoId, solicitud }: PeticionDeConfirmar,
    quien: Operador,
  ): Promise<MovimientoDeCajaDto> {
    const { consultas } = this.dependencias;
    const por = await cargarParaResolver(this.dependencias, movimientoId);
    exigirTrasladoSiSeAmplio(quien !== operador, por.propias);
    const destino = await this.turnoQueRecibe(operador, por, solicitud);
    await exigirOtraPersona(this.dependencias, operador, por);
    await this.confirmarElMovimiento(operador, por, solicitud);
    await this.dependencias.movimientos.guardarConfirmacion(por.movimiento);
    if (destino) {
      const reflejo = await ingresoPorTransito(this.dependencias, operador, { destino, origen: por.propias });
      await this.dependencias.movimientos.agregar(reflejo);
    }
    return consultas.obtener(movimientoId);
  }

  /** Confirma el movimiento: un depósito con Bancos queda ligado a su nota (VCJ-10). */
  private async confirmarElMovimiento(
    operador: Operador,
    por: MovimientoPorResolver,
    solicitud: SolicitudDeConfirmacion,
  ): Promise<void> {
    const notaDeBancos = await notaDeBancosDelDeposito(this.dependencias, operador, {
      movimiento: por.propias,
      datos: solicitud,
    });
    if (notaDeBancos) por.movimiento.confirmarConNotaDeBancos(operador.usuarioId, notaDeBancos);
    else por.movimiento.confirmar(operador.usuarioId);
  }

  /** El turno que recibe un traslado; nulo en un depósito. Ahí también se revisa quién puede confirmar. */
  private async turnoQueRecibe(
    operador: Operador,
    por: MovimientoPorResolver,
    solicitud: SolicitudDeConfirmacion,
  ): Promise<Turno | null> {
    if (por.propias.tipo !== 'traslado') {
      await exigirPermiso(this.dependencias.permisosDeUsuario, operador, PERMISO_DE_CONFIRMAR);
      if (por.propias.tipo !== 'deposito') throw new MovimientoSinTransito();
      return null;
    }
    return turnoQueRecibeElTraslado(this.dependencias, operador, {
      movimientoId: por.propias.id.valor,
      turnoDestinoId: solicitud.turnoDestinoId,
      cajaDeOrigenId: por.propias.cajaId,
    });
  }
}
