import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ProductoSanitarioDto } from '../../dto/producto-sanitario.dto.js';
import type { DependenciasDeProductosSanitarios } from './dependencias-de-productos-sanitarios.js';

export class ObtenerProductoSanitario {
  constructor(
    private readonly dependencias: Pick<DependenciasDeProductosSanitarios, 'unidadDeTrabajo' | 'consultas'>,
  ) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, productoSanitarioId: string): Promise<ProductoSanitarioDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(productoSanitarioId));
  }
}
