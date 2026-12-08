import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ProductoSanitario } from '../../../dominio/producto-sanitario.js';
import { datosDeProductoSanitario } from '../../datos-de-producto-sanitario.js';
import type { ProductoSanitarioDto, SolicitudDeProductoSanitario } from '../../dto/producto-sanitario.dto.js';
import type { DependenciasDeProductosSanitarios } from './dependencias-de-productos-sanitarios.js';

export class CrearProductoSanitario {
  constructor(private readonly dependencias: DependenciasDeProductosSanitarios) {}

  /**
   * @throws ProductoSanitarioInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoNoEncontrado si el artículo no existe o no es de la empresa.
   * @throws RecursoDuplicado si repite el nombre o el artículo ya está ligado a otro producto.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeProductoSanitario): Promise<ProductoSanitarioDto> {
    const { unidadDeTrabajo, repositorio, consultas, articulos } = this.dependencias;
    const productoSanitario = ProductoSanitario.crear(
      Identificador.desde(operador.empresaId),
      datosDeProductoSanitario(solicitud),
    );
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (solicitud.articuloId) await articulos.exigir(solicitud.articuloId);
      await repositorio.agregar(productoSanitario);
      return consultas.obtener(productoSanitario.id.valor);
    });
  }
}
