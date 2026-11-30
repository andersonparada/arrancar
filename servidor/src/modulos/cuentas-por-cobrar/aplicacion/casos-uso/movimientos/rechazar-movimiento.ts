import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { turnoQueRecibeElTraslado } from './receptor-de-traslado.js';
import { TurnoNoAbierto } from '../../../dominio/errores-de-turnos.js';
import { PERMISO_DE_CONFIRMAR } from '../../../dominio/reglas-de-movimientos.js';
import type { MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { SolicitudDeConfirmacion } from '../../dto/movimiento.dto.js';
import {
  exigirTrasladoSiSeAmplio,
  operadorQueVeElTraslado,
  type ResolucionDeTraslado,
} from './receptor-de-traslado.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import {
  cargarParaResolver,
  exigirOtraPersona,
  ingresoPorTransito,
  type MovimientoPorResolver,
} from './transito-de-movimientos.js';

export class RechazarMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Rechaza un depósito o un traslado en tránsito. El dinero no se pierde: vuelve a la caja de origen como un ingreso
   * ligado al movimiento, en su turno abierto (el turno donde salió pudo haberse cerrado ya).
   * @throws RecursoNoEncontrado si el movimiento no existe o el operador no ve su caja.
   * @throws AccesoDenegado, MovimientoYaConfirmado, MovimientoSinTransito.
   * @throws TurnoNoAbierto si la caja de origen no tiene un turno abierto donde recibir el dinero.
   * @throws AutoaprobacionNoPermitida si lo registró quien intenta rechazarlo y hay otra persona que puede hacerlo.
   */
  async ejecutar(
    operador: Operador,
    movimientoId: string,
    solicitud: SolicitudDeConfirmacion = { turnoDestinoId: null },
  ): Promise<MovimientoDeCajaDto> {
    const { unidadDeTrabajo, consultas, turnos, movimientos } = this.dependencias;
    const resolucion = { movimientoId, turnoDestinoId: solicitud.turnoDestinoId };
    const quien = await operadorQueVeElTraslado(this.dependencias, operador, resolucion);
    return unidadDeTrabajo.ejecutar(quien, async () => {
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
    });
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
