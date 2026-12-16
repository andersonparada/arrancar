import { usarFormulario } from '@/modulos/core/composables/usar-formulario';

/**
 * Una llamada al servidor con estado de envío y errores por campo (`usarFormulario`) que devuelve lo que respondió, o
 * `null` si falló (el aviso ya salió).
 */
export function usarLlamada() {
  const { enviando, errores, enviar } = usarFormulario();

  async function llamar<T>(accion: () => Promise<T>): Promise<T | null> {
    let resultado: T | null = null;
    const bien = await enviar(async () => {
      resultado = await accion();
    });
    return bien ? resultado : null;
  }

  return { enviando, errores, llamar };
}
