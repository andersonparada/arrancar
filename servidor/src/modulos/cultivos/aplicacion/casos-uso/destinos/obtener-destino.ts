import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DestinoDto } from '../../dto/destino.dto.js';
import type { DependenciasDeDestinos } from './dependencias-de-destinos.js';

export class ObtenerDestino {
  constructor(private readonly dependencias: Pick<DependenciasDeDestinos, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, destinoId: string): Promise<DestinoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(destinoId));
  }
}
