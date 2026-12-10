import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { JornadaDto } from '../../dto/jornada.dto.js';
import { jornadaExistente, type DependenciasDeJornadas } from './dependencias-de-jornadas.js';

export class CerrarJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /**
   * Cierra la jornada: ya no admite más capturas.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws CambioSinEfecto si ya estaba cerrada.
   */
  ejecutar(operador: Operador, jornadaId: string): Promise<JornadaDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornada = await jornadaExistente(repositorio, jornadaId);
      jornada.cerrar();
      await repositorio.guardar(jornada);
      return consultas.obtener(jornadaId);
    });
  }
}
