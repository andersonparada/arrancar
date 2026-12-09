import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiProductos, type Producto } from '../../servicios/productos.api';

/** Eliminar un producto, después de confirmarlo: solo si no se ha usado; si ya se usó, se inactiva. */
export function usarEliminacionDeProducto(alEliminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(registro: Producto): Promise<void> {
    const mensaje = `¿Eliminar el producto "${registro.nombre}"? Esta acción no se puede deshacer. Si ya se usó, mejor inactívelo.`;
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar producto',
      mensaje,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiProductos.eliminar(registro.id)))) return;
    avisos.exito('Producto eliminado.');
    await alEliminar();
  }

  return { eliminar };
}
