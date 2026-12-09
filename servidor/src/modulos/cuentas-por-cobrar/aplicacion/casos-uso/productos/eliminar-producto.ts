import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { productoExistente, type DependenciasDeProductos } from '../../apoyo/productos/dependencias-de-productos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class EliminarProducto extends CasoDeUsoConFuncion<string, void> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeProductos) {
    super(dependencias.guardia);
  }

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si tiene ventas o forma parte de otro combo (la base de datos lo impide).
   */
  protected async correr(operador: Operador, productoId: string): Promise<void> {
    const { repositorio, consultas, auditoria } = this.dependencias;
    const producto = await productoExistente(repositorio, productoId);
    const anterior = await consultas.obtener(productoId);
    await repositorio.eliminar(producto);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.productos',
      registroId: productoId,
      accion: 'eliminar',
      anterior,
    });
  }
}
