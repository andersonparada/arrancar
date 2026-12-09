import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { turnoQueRecibeElTraslado } from '../../apoyo/movimientos/receptor-de-traslado.js';
import { TurnoNoAbierto } from '../../../dominio/errores-de-turnos.js';
import { PERMISO_DE_CONFIRMAR } from '../../../dominio/reglas-de-movimientos.js';
import type { MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { SolicitudDeConfirmacion } from '../../dto/movimiento.dto.js';
import {
  exigirTrasladoSiSeAmplio,
  operadorQueVeElTraslado,
  type ResolucionDeTraslado,
} from '../../apoyo/movimientos/receptor-de-traslado.js';
import type { DependenciasDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import {
  cargarParaResolver,
  exigirOtraPersona,
  ingresoPorTransito,
  type MovimientoPorResolver,
} from '../../apoyo/movimientos/transito-de-movimientos.js';

/** Qué movimiento se rechaza y, si es un traslado, el turno que iba a recibirlo. */
export interface PeticionDeRechazar {
  movimientoId: string;
  solicitud?: SolicitudDeConfirmacion;
}

export class RechazarMovimiento extends CasoDeUsoConFuncion<PeticionDeRechazar, MovimientoDeCajaDto, Operador> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeMovimientos) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(
    operador: Operador,
    { movimientoId, solicitud }: PeticionDeRechazar,
  ): Promise<Operador> {
    return operadorQueVeElTraslado(this.dependencias, operador, {
      movimientoId,
      turnoDestinoId: solicitud?.turnoDestinoId ?? null,
    });
  }

  protected override contextoDe(_operador: Operador, quien: Operador): Operador {
    return quien;
  }

  /**
   * Rechaza un depósito o un traslado en tránsito. El dinero no se pierde: vuelve a la caja de origen como un ingreso
   * ligado al movimiento, en su turno abierto (el turno donde salió pudo haberse cerrado ya).
   * @throws RecursoNoEncontrado si el movimiento no existe o el operador no ve su caja.
   * @throws AccesoDenegado, MovimientoYaConfirmado, MovimientoSinTransito.
   * @throws TurnoNoAbierto si la caja de origen no tiene un turno abierto donde recibir el dinero.
   * @throws AutoaprobacionNoPermitida si lo registró quien intenta rechazarlo y hay otra persona que puede hacerlo.
   */
  protected async correr(
    operador: Operador,
    { movimientoId, solicitud = { turnoDestinoId: null } }: PeticionDeRechazar,
    quien: Operador,
  ): Promise<MovimientoDeCajaDto> {
    const { consultas, turnos, movimientos } = this.dependencias;
    const resolucion = { movimientoId, turnoDestinoId: solicitud.turnoDestinoId };
    const por = await cargarParaResolver(this.dependencias, movimientoId);
    exigirTrasladoSiSeAmplio(quien !== operador, por.propias);
    await this.exigirQuienResuelve(operador, por, resolucion);
    await exigirOtraPersona(this.dependencias, operador, por);
    por.movimiento.rechazar(operador.usuarioId);
    const abierto = await turnos.abiertoDeLaCaja(por.propias.cajaId);
    if (!abierto) throw new TurnoNoAbierto();
    await movimientos.guardarConfirmacion(por.movimiento);
    const contramovimiento = await ingresoPorTransito(this.dependencias, operador, {
      destino: abierto,
      origen: por.propias,
    });
    await movimientos.agregar(contramovimiento);
    return consultas.obtener(movimientoId);
  }

  /** Rechaza quien tiene `movimientos.confirmar` o, en un traslado, el responsable del turno que iba a recibirlo. */
  private async exigirQuienResuelve(
    operador: Operador,
    por: MovimientoPorResolver,
    resolucion: ResolucionDeTraslado,
  ): Promise<void> {
    const { permisosDeUsuario } = this.dependencias;
    if (await operadorTienePermiso(permisosDeUsuario, operador, PERMISO_DE_CONFIRMAR)) return;
    if (por.propias.tipo !== 'traslado' || !resolucion.turnoDestinoId) throw new AccesoDenegado();
    await turnoQueRecibeElTraslado(this.dependencias, operador, { ...resolucion, cajaDeOrigenId: por.propias.cajaId });
  }
}
