import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { clasesAdmitidas } from '../../../dominio/origenes-de-rubro.js';
import type { OrigenesDeRubroDto } from '../../dto/origenes.dto.js';
import { rubroExistente } from '../rubros/dependencias-de-rubros.js';
import { describirOrigenes, origenesVisibles, type DependenciasDeOrigenes } from './dependencias-de-origenes.js';

export class ConsultarOrigenes {
  constructor(private readonly dependencias: DependenciasDeOrigenes) {}

  /** @throws RecursoNoEncontrado si el rubro no existe o no es de la empresa. */
  ejecutar(operador: Operador, rubroId: string): Promise<OrigenesDeRubroDto> {
    const { unidadDeTrabajo, rubros, origenes, catalogo, modulosActivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const clases = clasesAdmitidas((await rubroExistente(rubros, rubroId)).instantanea().mide);
      const visibles = await origenesVisibles(modulosActivos, operador);
      const ligados = await describirOrigenes(catalogo, visibles, await origenes.deRubro(rubroId));
      const admite = {
        cuentas: visibles.cuentas && clases.includes('cuenta'),
        conceptos: visibles.conceptos && clases.includes('concepto'),
      };
      return { ...ligados, admite };
    });
  }
}
