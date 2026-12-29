import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrigenesDto } from '../../dto/origenes.dto.js';
import { rubroExistente } from '../rubros/dependencias-de-rubros.js';
import { describirOrigenes, origenesVisibles, type DependenciasDeOrigenes } from './dependencias-de-origenes.js';

export class ConsultarOrigenes {
  constructor(private readonly dependencias: DependenciasDeOrigenes) {}

  /** @throws RecursoNoEncontrado si el rubro no existe o no es de la empresa. */
  ejecutar(operador: Operador, rubroId: string): Promise<OrigenesDto> {
    const { unidadDeTrabajo, rubros, origenes, catalogo, modulosActivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await rubroExistente(rubros, rubroId);
      const visibles = await origenesVisibles(modulosActivos, operador);
      return describirOrigenes(catalogo, visibles, await origenes.deRubro(rubroId));
    });
  }
}
