import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import type { VistaDeCuadrilla } from '../../dto/cuadrilla.dto.js';
import type { RespuestaDeJornada, SolicitudDeJornada } from '../../dto/jornada-de-cuadrilla.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { proyectarMontosDeJornada } from '../../proyector-de-cuadrillas.js';
import type { DependenciasDeJornadas, Operador } from './dependencias-de-jornadas.js';
import { avisosAlAnotar, prepararJornada } from './preparar-jornada.js';

export class RegistrarJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /**
   * Anota lo que una cuadrilla hizo un día, sin nombres. Copia de la cuadrilla la clase, el grupo, la unidad y lo
   * pactado. Con la misma clave, un reintento devuelve lo ya anotado.
   * @throws RecursoNoEncontrado, CuadrillaCerrada, FechaFueraDeLaCuadrilla, JornadaEnFechaFutura,
   *   JornadaEnOtraLocalidad o JornadaInvalida.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeJornada, vista: VistaDeCuadrilla): Promise<RespuestaDeJornada> {
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const { empresaId, usuarioId } = operador;
    const { claveDeIdempotencia: clave } = solicitud;
    const identidad = { empresaId, usuarioId, clave, operacion: 'jornada_de_cuadrilla' };
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, identidad, () => this.registrar(operador, { solicitud, vista })),
    );
  }

  private async registrar(
    operador: Operador,
    { solicitud, vista }: { solicitud: SolicitudDeJornada; vista: VistaDeCuadrilla },
  ): Promise<RespuestaDeJornada> {
    const { cuadrillas, jornadas, consultas } = this.dependencias;
    const cuadrilla = await cuadrillaExistente(cuadrillas, solicitud.cuadrillaId);
    const jornada = await prepararJornada(this.dependencias, operador, { cuadrilla, datos: solicitud });
    await jornadas.agregar(jornada);
    const avisos = await avisosAlAnotar(this.dependencias, operador, jornada);
    const dto = await consultas.obtener(jornada.id.valor);
    return { jornada: proyectarMontosDeJornada(dto, vista), avisos };
  }
}
