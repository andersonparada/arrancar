import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import { problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { apiFierros, type ArchivoDeFierro, type Fierro } from '../../servicios/fierros.api';
import { SOLO_FOTO } from '../archivos/reglas-de-archivos';

const NOMBRES: Record<ArchivoDeFierro, string> = { imagen: 'la imagen', documento: 'el documento del registro' };

/** Quitar un archivo del fierro, después de confirmar: se borra y queda en la auditoría. */
function usarQuitarArchivo(fierro: Ref<Fierro | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  return async (cual: ArchivoDeFierro): Promise<void> => {
    const actual = fierro.value;
    if (!actual) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Quitar el archivo',
      mensaje: `¿Quitar ${NOMBRES[cual]} del fierro «${actual.nombre}»? El archivo se borra y no se puede recuperar; queda anotado en la auditoría.`,
      textoConfirmar: 'Quitar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiFierros.quitarArchivo(actual.id, cual)))) return;
    avisos.exito('Archivo quitado.');
    await recargar();
  };
}

/** La ventana de la imagen y el documento de un fierro. */
export function usarArchivosDeFierro(fierros: Ref<Fierro[]>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const elegidoId = ref<string | null>(null);
  const fierro = computed(() => fierros.value.find((f) => f.id === elegidoId.value) ?? null);
  const subida = usarSubidaDeDocumento(
    (cual, archivo) => apiFierros.subirArchivo(elegidoId.value as string, cual as ArchivoDeFierro, archivo),
    recargar,
    'Archivo guardado.',
  );

  async function subir(cual: ArchivoDeFierro, archivo: File): Promise<void> {
    const problema = cual === 'imagen' ? problemaDelDocumento(archivo, SOLO_FOTO) : null;
    if (problema) return avisos.error(problema);
    await subida.subir(cual, archivo);
  }

  return {
    fierro,
    enCurso: subida.enCurso,
    abrir: (elegido: Fierro) => (elegidoId.value = elegido.id),
    cerrar: () => (elegidoId.value = null),
    subir,
    quitar: usarQuitarArchivo(fierro, recargar),
  };
}
