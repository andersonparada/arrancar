import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReproduccionDeLaHembraDto } from '../../dto/reproduccion.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { armarReproduccionDeLaHembra, type EventosDeLaHembra } from './armar-reproduccion-de-la-hembra.js';
import type { DependenciasDeReproduccion } from './dependencias-de-reproduccion.js';

export class ReproduccionDeLaHembra {
  constructor(private readonly dependencias: DependenciasDeReproduccion) {}

  /**
   * Todo lo reproductivo de una hembra: sus servicios, diagnósticos, partos y lactancias, su estado derivado de ellos
   * (no se guarda), la fecha probable de parto y sus indicadores.
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   */
  ejecutar(operador: Operador, hembraId: string): Promise<ReproduccionDeLaHembraDto> {
    const { unidadDeTrabajo, animales, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { fechaDeNacimiento } = (await animalExistente(animales, hembraId)).instantanea();
      const hoy = await reloj.hoy(operador);
      return armarReproduccionDeLaHembra({ hembraId, fechaDeNacimiento, hoy }, await this.eventos(hembraId));
    });
  }

  private async eventos(hembraId: string): Promise<EventosDeLaHembra> {
    const { consultasDeServicios, consultasDeDiagnosticos, consultasDePartos } = this.dependencias;
    return {
      servicios: await consultasDeServicios.deLaHembra(hembraId),
      diagnosticos: await consultasDeDiagnosticos.deLaHembra(hembraId),
      partos: await consultasDePartos.deLaMadre(hembraId),
      lactancias: await consultasDePartos.lactanciasDeLaHembra(hembraId),
    };
  }
}
