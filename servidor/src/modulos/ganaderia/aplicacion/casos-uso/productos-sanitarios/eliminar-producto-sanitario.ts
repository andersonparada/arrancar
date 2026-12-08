import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  productoSanitarioExistente,
  type DependenciasDeProductosSanitarios,
} from './dependencias-de-productos-sanitarios.js';

export class EliminarProductoSanitario {
  constructor(private readonly dependencias: DependenciasDeProductosSanitarios) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si algo lo usa (la base de datos lo impide): entonces se inactiva.
   */
  ejecutar(operador: Operador, productoSanitarioId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const productoSanitario = await productoSanitarioExistente(repositorio, productoSanitarioId);
      const anterior = await consultas.obtener(productoSanitarioId);
      await repositorio.eliminar(productoSanitario);
      await auditoria.registrar({
        recurso: 'ganaderia.productos-sanitarios',
        registroId: productoSanitarioId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
