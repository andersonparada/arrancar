import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MovimientoSinTransito } from '../../../dominio/errores-de-movimientos.js';
import { PERMISO_DE_CONFIRMAR } from '../../../dominio/reglas-de-movimientos.js';
import type { Turno } from '../../../dominio/turno.js';
import type { MovimientoDeCajaDto, SolicitudDeConfirmacion } from '../../dto/movimiento.dto.js';
import { exigirCajaEncendida } from '../../exigir-caja-encendida.js';
import { notaDeBancosDelDeposito } from '../../nota-de-bancos-del-deposito.js';
import { exigirPermiso } from '../../exigir-permiso.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import {
  cargarParaResolver,
  exigirOtraPersona,
  ingresoPorTransito,
  type MovimientoPorResolver,
} from './transito-de-movimientos.js';
import { exigirTrasladoSiSeAmplio, operadorQueVeElTraslado, turnoQueRecibeElTraslado } from './receptor-de-traslado.js';

export class ConfirmarMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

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
  async ejecutar(
    operador: Operador,
    movimientoId: string,
    solicitud: SolicitudDeConfirmacion,
  ): Promise<MovimientoDeCajaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    const resolucion = { movimientoId, turnoDestinoId: solicitud.turnoDestinoId };
    const quien = await operadorQueVeElTraslado(this.dependencias, operador, resolucion);
    return unidadDeTrabajo.ejecutar(quien, async () => {
      await exigirCajaEncendida(this.dependencias.funciones);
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
    });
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
