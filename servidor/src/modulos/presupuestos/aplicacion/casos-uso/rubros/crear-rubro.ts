import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Rubro } from '../../../dominio/rubro.js';
import { datosDeRubro } from '../../datos-de-rubro.js';
import type { RubroDto, SolicitudDeRubro } from '../../dto/rubro.dto.js';
import type { DependenciasDeRubros } from './dependencias-de-rubros.js';

export class CrearRubro {
  constructor(private readonly dependencias: DependenciasDeRubros) {}

  /**
   * @throws RubroInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeRubro): Promise<RubroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const rubro = Rubro.crear(Identificador.desde(operador.empresaId), datosDeRubro(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.agregar(rubro);
      return consultas.obtener(rubro.id.valor);
    });
  }
}
