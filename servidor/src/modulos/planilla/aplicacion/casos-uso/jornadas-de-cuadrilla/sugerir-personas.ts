import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { PersonaSugeridaDto } from '../../dto/jornada-de-cuadrilla.dto.js';
import type { Operador } from './dependencias-de-jornadas.js';
import type { DependenciasDelReparto } from './dependencias-del-reparto.js';

export class SugerirPersonas {
  constructor(private readonly dependencias: DependenciasDelReparto) {}

  /**
   * A quién proponer en el reparto: primero los de las últimas jornadas de la cuadrilla y después los de su grupo.
   * @throws RecursoNoEncontrado, JornadaDeContratista o JornadaAnulada.
   */
  ejecutar(operador: Operador, jornadaId: string, buscar: string | null): Promise<PersonaSugeridaDto[]> {
    const { unidadDeTrabajo, jornadas, delReparto } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornada = await jornadas.buscar(Identificador.desde(jornadaId));
      if (!jornada) throw new RecursoNoEncontrado('La jornada');
      jornada.exigirRepartible();
      const { cuadrillaId, grupoDePagoId, fecha, conceptoDeUnidadesId } = jornada.instantanea();
      return delReparto.sugeridas({
        jornadaId,
        cuadrillaId,
        grupoDePagoId: grupoDePagoId!,
        fecha,
        conceptoDeUnidadesId,
        buscar: buscar?.trim() || null,
      });
    });
  }
}
