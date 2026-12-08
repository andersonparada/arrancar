import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeProductoSanitario } from '../../datos-de-producto-sanitario.js';
import type { ProductoSanitarioDto, SolicitudDeProductoSanitario } from '../../dto/producto-sanitario.dto.js';
import {
  productoSanitarioExistente,
  type DependenciasDeProductosSanitarios,
} from './dependencias-de-productos-sanitarios.js';

interface CambioDeProductoSanitario {
  productoSanitarioId: string;
  solicitud: SolicitudDeProductoSanitario;
}

export class ActualizarProductoSanitario {
  constructor(private readonly dependencias: DependenciasDeProductosSanitarios) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa, o si el artículo nuevo no es de la empresa. */
  ejecutar(
    operador: Operador,
    { productoSanitarioId, solicitud }: CambioDeProductoSanitario,
  ): Promise<ProductoSanitarioDto> {
    const { unidadDeTrabajo, repositorio, consultas, articulos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const productoSanitario = await productoSanitarioExistente(repositorio, productoSanitarioId);
      const anterior = await consultas.obtener(productoSanitarioId);
      if (solicitud.articuloId && solicitud.articuloId !== anterior.articuloId)
        await articulos.exigir(solicitud.articuloId);
      productoSanitario.cambiarDatos(datosDeProductoSanitario(solicitud));
      await repositorio.guardar(productoSanitario);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'ganaderia.productos-sanitarios',
        registroId: productoSanitarioId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(productoSanitarioId);
    });
  }
}
