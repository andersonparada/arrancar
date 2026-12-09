import { usarAvisos } from '@/modulos/core/almacenes/avisos';

/** Cómo se pide y se avisa la eliminación de un registro de catálogo. */
export interface OpcionesDeEliminacion<Registro> {
  /** Qué se está eliminando, para la pregunta de la confirmación («el rubro "Siembra"»). */
  descripcion: (registro: Registro) => string;
  /** Lo que se llevará consigo y lo que se conserva (el resumen de la confirmación). */
  consecuencia: string;
  /** El aviso cuando salió bien. */
  hecho: string;
  eliminar: (registro: Registro) => Promise<unknown>;
  recargar: () => Promise<void>;
}

/**
 * Eliminar un registro de catálogo: confirma con el resumen de lo que pasará, avisa si el servidor lo niega porque otros
 * registros lo usan (su mensaje dice cómo corregirlo) y recarga la lista.
 */
export function usarEliminacion<Registro>(opciones: OpcionesDeEliminacion<Registro>) {
  const avisos = usarAvisos();

  async function eliminar(registro: Registro): Promise<boolean> {
    const aceptado = await avisos.confirmar({
      titulo: 'Eliminar',
      mensaje: `¿Eliminar ${opciones.descripcion(registro)}? ${opciones.consecuencia}`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!aceptado) return false;
    try {
      await opciones.eliminar(registro);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar.');
      return false;
    }
    avisos.exito(opciones.hecho);
    await opciones.recargar();
    return true;
  }

  return { eliminar };
}
