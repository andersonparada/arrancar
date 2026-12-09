import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { Jornada, JornadaInvalida } from '../../../dominio/jornada.js';
import type { JornadaDto, SolicitudDeJornada } from '../../dto/jornada.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeJornadas } from './dependencias-de-jornadas.js';

export class CrearJornada {
  constructor(private readonly dependencias: DependenciasDeJornadas) {}

  /**
   * Abre una jornada en una finca (y, si se dice, para un lote de esa finca).
   * @throws RecursoNoEncontrado si la finca o el lote no existen o el operador no los ve.
   * @throws FechaFutura o JornadaInvalida si no cumple las reglas.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeJornada): Promise<JornadaDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, localidades, lotes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de la jornada');
      await localidades.exigir(solicitud.localidadId);
      if (solicitud.loteId !== null) {
        const lote = await loteExistente(lotes, solicitud.loteId);
        if (lote.instantanea().localidadId !== solicitud.localidadId)
          throw new JornadaInvalida('El lote es de otra finca que la jornada.');
      }
      const jornada = Jornada.abrir(Identificador.desde(operador.empresaId), solicitud);
      await repositorio.agregar(jornada);
      return consultas.obtener(jornada.id.valor);
    });
  }
}
