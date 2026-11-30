import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { productoExistente, type DependenciasDeProductos } from './dependencias-de-productos.js';

export class EliminarProducto {
  constructor(private readonly dependencias: DependenciasDeProductos) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si tiene ventas o forma parte de otro combo (la base de datos lo impide).
   */
  ejecutar(operador: Operador, productoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const producto = await productoExistente(repositorio, productoId);
      const anterior = await consultas.obtener(productoId);
      await repositorio.eliminar(producto);
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.productos',
        registroId: productoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
