import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoSanitarioDto } from '../../dto/producto-sanitario.dto.js';
import type { DependenciasDeProductosSanitarios } from './dependencias-de-productos-sanitarios.js';

/** Los productos sanitarios de la empresa, ordenados por nombre. */
export class ListarProductosSanitarios {
  constructor(
    private readonly dependencias: Pick<DependenciasDeProductosSanitarios, 'unidadDeTrabajo' | 'consultas'>,
  ) {}

  ejecutar(operador: Operador): Promise<ProductoSanitarioDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
