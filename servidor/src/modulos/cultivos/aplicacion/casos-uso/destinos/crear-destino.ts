import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Destino } from '../../../dominio/destino.js';
import { datosDeDestino } from '../../datos-de-destino.js';
import type { DestinoDto, SolicitudDeDestino } from '../../dto/destino.dto.js';
import type { DependenciasDeDestinos } from './dependencias-de-destinos.js';

export class CrearDestino {
  constructor(private readonly dependencias: DependenciasDeDestinos) {}

  /**
   * @throws DestinoInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeDestino): Promise<DestinoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const destino = Destino.crear(Identificador.desde(operador.empresaId), datosDeDestino(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.agregar(destino);
      return consultas.obtener(destino.id.valor);
    });
  }
}
