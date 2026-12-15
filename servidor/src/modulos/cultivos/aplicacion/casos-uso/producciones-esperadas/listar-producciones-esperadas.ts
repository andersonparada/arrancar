import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProduccionEsperadaDto } from '../../dto/produccion-esperada.dto.js';
import type { DependenciasDeProduccionesEsperadas } from './dependencias-de-producciones-esperadas.js';

export class ListarProduccionesEsperadas {
  constructor(private readonly dependencias: DependenciasDeProduccionesEsperadas) {}

  /** @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve. */
  ejecutar(operador: Operador, cicloId: string): Promise<ProduccionEsperadaDto[]> {
    const { unidadDeTrabajo, consultasDeCiclos, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await consultasDeCiclos.obtener(cicloId);
      return consultas.listar(cicloId);
    });
  }
}
