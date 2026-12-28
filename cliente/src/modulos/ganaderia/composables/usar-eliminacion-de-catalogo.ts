import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';

/** Cómo se llama lo que se elimina y cómo se borra en el servidor. */
export interface DatosDeEliminacion<Registro> {
  /** Título de la confirmación: «Eliminar fierro». */
  titulo: string;
  /** Con artículo, para armar la frase: «el fierro». */
  nombreConArticulo: string;
  femenino?: boolean;
  /** «Fierro eliminado.» */
  aviso: string;
  nombreDe: (registro: Registro) => string;
  eliminar: (registro: Registro) => Promise<unknown>;
}

/**
 * Eliminar un registro de catálogo, después de confirmarlo. Lo que ya tiene animales o aplicaciones no se puede
 * eliminar: el servidor lo rechaza con un mensaje, y en la confirmación se recuerda que inactivarlo es la salida.
 */
export function usarEliminacionDeCatalogo<Registro>(
  datos: DatosDeEliminacion<Registro>,
  alEliminar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(registro: Registro): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: datos.titulo,
      mensaje:
        `¿Eliminar ${datos.nombreConArticulo} «${datos.nombreDe(registro)}»? No se puede deshacer. ` +
        `Si ya se usó, no se podrá eliminar: en ese caso, inactíve${datos.femenino ? 'la' : 'lo'} desde Editar.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => datos.eliminar(registro)))) return;
    avisos.exito(datos.aviso);
    await alEliminar();
  }

  return { eliminar };
}
