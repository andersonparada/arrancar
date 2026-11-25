import { ref } from 'vue';
import { usarAvisos } from '../almacenes/avisos';
import { PDF_O_FOTO, problemaDelDocumento } from '../utilidades/documentos';

type Enviar = (id: string, archivo: File) => Promise<unknown>;

/** Manda el archivo, avisa cómo salió (con el mensaje del servidor si falló) y vuelve a pedir los datos. */
function crearEnvio(enviar: Enviar, alTerminar: () => Promise<void>, aviso: string) {
  const avisos = usarAvisos();
  return async (id: string, archivo: File): Promise<void> => {
    try {
      await enviar(id, archivo);
      avisos.exito(aviso);
    } catch (causa) {
      avisos.error(causa instanceof Error ? causa.message : 'No se pudo subir el archivo. Intente de nuevo.');
    } finally {
      await alTerminar();
    }
  };
}

/**
 * Sube (o reemplaza) el documento de un registro de una lista o ficha. Revisa el archivo antes de enviarlo y manda uno
 * a la vez. `enCurso` es el id del registro que se está enviando, para marcar solo su botón.
 */
export function usarSubidaDeDocumento(enviar: Enviar, alTerminar: () => Promise<void>, aviso: string) {
  const avisos = usarAvisos();
  const enCurso = ref<string | null>(null);
  const mandar = crearEnvio(enviar, alTerminar, aviso);

  async function subir(id: string, archivo: File): Promise<void> {
    if (enCurso.value) return;
    const problema = problemaDelDocumento(archivo, PDF_O_FOTO);
    if (problema) return avisos.error(problema);
    enCurso.value = id;
    await mandar(id, archivo);
    enCurso.value = null;
  }

  return { enCurso, subir };
}
