import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizacionesDelLibro, type AutorizacionDelLibro } from '../../servicios/autorizaciones-del-libro.api';

/** Eliminar una autorización del libro, después de confirmarlo: no se puede deshacer. */
export function usarEliminacionDeAutorizacionDelLibro(alEliminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void> {
    const mensaje = `¿Eliminar la autorización del libro "${autorizacionDelLibro.numeroDeAutorizacion}"? Esta acción no se puede deshacer.`;
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar autorización del libro',
      mensaje,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiAutorizacionesDelLibro.eliminar(autorizacionDelLibro.id)))) return;
    avisos.exito('Autorización del libro eliminada.');
    await alEliminar();
  }

  return { eliminar };
}
