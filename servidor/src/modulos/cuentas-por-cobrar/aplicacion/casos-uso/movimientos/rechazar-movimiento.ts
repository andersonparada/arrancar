import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TurnoNoAbierto } from '../../../dominio/errores-de-turnos.js';
import { PERMISO_DE_CONFIRMAR } from '../../../dominio/reglas-de-movimientos.js';
import type { MovimientoDeCajaDto } from '../../dto/movimiento.dto.js';
import { exigirPermiso } from '../../exigir-permiso.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { cargarParaResolver, exigirOtraPersona, ingresoPorTransito } from './transito-de-movimientos.js';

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
  ejecutar(operador: Operador, movimientoId: string): Promise<MovimientoDeCajaDto> {
    const { unidadDeTrabajo, consultas, permisosDeUsuario, turnos, movimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirPermiso(permisosDeUsuario, operador, PERMISO_DE_CONFIRMAR);
      const por = await cargarParaResolver(this.dependencias, movimientoId);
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
}
