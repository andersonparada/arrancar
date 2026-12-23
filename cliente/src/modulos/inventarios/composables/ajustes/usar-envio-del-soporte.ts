import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Ajuste } from '../../servicios/ajustes.api';
import { unaSolaVez } from '../compartido/una-sola-vez';

/**
 * Lo común de las ventanas del soporte y la factura: revisa, envía una sola vez, deja el ajuste como lo devuelve el
 * servidor, repite sus avisos y cierra. Mientras envía no se puede cerrar.
 */
export function usarEnvioDelSoporte(ajuste: Ref<Ajuste | null>, cerrarVentana: () => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const cerrar = () => {
    if (!enviando.value) cerrarVentana();
  };

  async function mandar(enviarAlServidor: () => Promise<Ajuste>, exito: string): Promise<void> {
    let guardado: Ajuste | null = null;
    await enviar(async () => (guardado = await enviarAlServidor()));
    const resultado = guardado as Ajuste | null;
    if (!resultado) return;
    ajuste.value = resultado;
    avisos.exito(exito);
    resultado.avisos.forEach((aviso) => avisos.info(aviso));
    cerrarVentana();
  }

  const guardarCon = (revisar: () => Record<string, string>, enviarlo: () => [() => Promise<Ajuste>, string]) =>
    unaSolaVez<void>(async () => {
      if (!ajuste.value) return;
      errores.value = revisar();
      if (Object.keys(errores.value).length) return;
      await mandar(...enviarlo());
    });

  return { enviando, errores, cerrar, guardarCon };
}

/** Sube el archivo elegido y devuelve su id; `null` si no se eligió ninguno (se conserva el que haya). */
export async function subirSiHayArchivo(
  guardar: (archivo: File) => Promise<{ archivoId: string }>,
  archivo: File | null,
): Promise<string | null> {
  return archivo ? (await guardar(archivo)).archivoId : null;
}
