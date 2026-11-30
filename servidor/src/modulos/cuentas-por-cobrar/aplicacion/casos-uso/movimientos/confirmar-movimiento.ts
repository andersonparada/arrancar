import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MovimientoSinTransito, TrasladoALaMismaCaja } from '../../../dominio/errores-de-movimientos.js';
import { PERMISO_DE_CONFIRMAR } from '../../../dominio/reglas-de-movimientos.js';
import type { Turno } from '../../../dominio/turno.js';
import type { MovimientoDeCajaDto, SolicitudDeConfirmacion } from '../../dto/movimiento.dto.js';
import { RECURSO_DE_CAJAS } from '../../ve-todas-las-cajas.js';
import { exigirPermiso } from '../../exigir-permiso.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import {
  cargarParaResolver,
  exigirOtraPersona,
  ingresoPorTransito,
  type MovimientoPorResolver,
} from './transito-de-movimientos.js';

export class ConfirmarMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Confirma un depósito (sin Bancos, con el permiso `movimientos.confirmar`) o acepta un traslado: lo acepta solo el
   * responsable del turno abierto que recibe, que indica su turno y el dinero entra a él como un ingreso ligado al
   * traslado. Otra persona distinta de quien lo registró, salvo en un negocio de una sola.
   * @throws RecursoNoEncontrado si el movimiento o el turno no existen o el operador no los ve.
   * @throws AccesoDenegado, MovimientoYaConfirmado, MovimientoSinTransito, TurnoNoAbierto, TrasladoALaMismaCaja.
   * @throws AutoaprobacionNoPermitida si lo registró quien intenta confirmarlo y hay otra persona que puede hacerlo.
   */
  async ejecutar(
    operador: Operador,
    movimientoId: string,
    solicitud: SolicitudDeConfirmacion,
  ): Promise<MovimientoDeCajaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    const quien = await this.operadorQueVeElTraslado(operador, solicitud);
    return unidadDeTrabajo.ejecutar(quien, async () => {
      const por = await cargarParaResolver(this.dependencias, movimientoId);
      const destino = await this.turnoQueRecibe(operador, por, solicitud);
      await exigirOtraPersona(this.dependencias, operador, por);
      por.movimiento.confirmar(operador.usuarioId);
      await this.dependencias.movimientos.guardarConfirmacion(por.movimiento);
      if (destino) {
        const reflejo = await ingresoPorTransito(this.dependencias, operador, { destino, origen: por.propias });
        await this.dependencias.movimientos.agregar(reflejo);
      }
      return consultas.obtener(movimientoId);
    });
  }

  /**
   * El responsable de un turno abierto no tiene por qué ver la caja de donde sale el traslado (S-02): para aceptarlo
   * la transacción abre el alcance de las cajas, solo en este caso de uso y solo si el turno indicado es suyo.
   */
  private async operadorQueVeElTraslado(operador: Operador, solicitud: SolicitudDeConfirmacion): Promise<Operador> {
    const turnoId = solicitud.turnoDestinoId;
    if (!turnoId) return operador;
    const { unidadDeTrabajo, turnos } = this.dependencias;
    const turno = await unidadDeTrabajo.ejecutar(operador, () => turnos.bloquear(turnoId, 'compartir'));
    if (turno?.instantanea().responsableId !== operador.usuarioId) return operador;
    return { ...operador, recursosAlcanceTotal: [...(operador.recursosAlcanceTotal ?? []), RECURSO_DE_CAJAS] };
  }

  /** El turno que recibe un traslado; nulo en un depósito. Ahí también se revisa quién puede confirmar. */
  private async turnoQueRecibe(
    operador: Operador,
    por: MovimientoPorResolver,
    solicitud: SolicitudDeConfirmacion,
  ): Promise<Turno | null> {
    const { permisosDeUsuario, turnos } = this.dependencias;
    if (por.propias.tipo !== 'traslado') {
      await exigirPermiso(permisosDeUsuario, operador, PERMISO_DE_CONFIRMAR);
      if (por.propias.tipo !== 'deposito') throw new MovimientoSinTransito();
      return null;
    }
    const destino = solicitud.turnoDestinoId ? await turnos.bloquear(solicitud.turnoDestinoId, 'compartir') : null;
    if (!destino) throw new RecursoNoEncontrado('El turno que recibe');
    destino.exigirAbierto();
    if (destino.instantanea().cajaId === por.propias.cajaId) throw new TrasladoALaMismaCaja();
    if (destino.instantanea().responsableId !== operador.usuarioId) throw new AccesoDenegado();
    return destino;
  }
}
