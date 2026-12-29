import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrigenesDto } from '../../dto/origenes.dto.js';
import { origenesVisibles, type DependenciasDeOrigenes } from './dependencias-de-origenes.js';

export class ListarOrigenesDisponibles {
  constructor(private readonly dependencias: DependenciasDeOrigenes) {}

  /** Lo que se puede elegir al armar un rubro, solo de los módulos encendidos. */
  ejecutar(operador: Operador): Promise<OrigenesDto> {
    const { unidadDeTrabajo, catalogo, modulosActivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const visibles = await origenesVisibles(modulosActivos, operador);
      return {
        cuentas: visibles.cuentas ? await catalogo.cuentasElegibles() : [],
        conceptos: visibles.conceptos ? await catalogo.conceptosElegibles() : [],
      };
    });
  }
}
