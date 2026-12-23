import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Documento } from '../../servicios/documentos.api';
import { unaSolaVez } from '../compartido/una-sola-vez';

/** Lo que cambia entre una devolución y una rebaja: qué revisar, qué decir, qué enviar. */
interface Envio {
  /** Lo que falta en la ventana, antes de molestar al servidor. */
  revisar: () => Record<string, string>;
  /** Lo que va a pasar, para confirmarlo. */
  pregunta: { titulo: string; mensaje: string; textoConfirmar: string };
  mandar: () => Promise<Documento>;
  exito: (documento: Documento) => string;
}

interface Herramientas {
  avisos: ReturnType<typeof usarAvisos>;
  formulario: ReturnType<typeof usarFormulario>;
  ventana: Ref<{ abierta: boolean }>;
  alTerminar: () => Promise<void>;
}

async function confirmarYEnviar(herramientas: Herramientas, envio: Envio): Promise<void> {
  const { avisos, formulario, ventana, alTerminar } = herramientas;
  formulario.errores.value = envio.revisar();
  if (Object.keys(formulario.errores.value).length) return avisos.error('Revise los campos marcados.');
  if (!(await avisos.confirmar(envio.pregunta))) return;
  const guardado: { documento: Documento | null } = { documento: null };
  const aceptado = await formulario.enviar(async () => {
    guardado.documento = await envio.mandar();
  });
  if (!aceptado || !guardado.documento) return;
  avisos.exito(envio.exito(guardado.documento));
  guardado.documento.avisos.forEach((aviso) => avisos.info(aviso));
  ventana.value.abierta = false;
  await alTerminar();
}

/**
 * Enviar una nota de crédito aplicada (devolución o rebaja): revisa, confirma con el resumen, envía, avisa con lo que el
 * servidor recomienda, cierra la ventana y recarga la bandeja.
 */
export function usarEnvioDeNota(ventana: Ref<{ abierta: boolean }>, alTerminar: () => Promise<void>) {
  const herramientas = { avisos: usarAvisos(), formulario: usarFormulario(), ventana, alTerminar };
  const { enviando, errores } = herramientas.formulario;
  const guardar = unaSolaVez((envio: Envio) => confirmarYEnviar(herramientas, envio));
  return { enviando, errores, guardar };
}
