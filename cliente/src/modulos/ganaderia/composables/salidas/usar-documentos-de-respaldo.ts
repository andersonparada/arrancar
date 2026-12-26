import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiDocumentosDeRespaldo,
  type DatosDeDocumento,
  type DocumentoDeRespaldo,
  type DuenoDeDocumento,
} from '../../servicios/documentos-de-respaldo.api';
import { datosDeDocumento, documentoNuevo, erroresDeDocumento, type EdicionDeDocumento } from './edicion-de-documento';
import { NOMBRES_DE_CLASE_DE_DOCUMENTO } from './textos-de-salidas';
import { usarArchivoDeDocumento } from './usar-archivo-de-documento';

/** Lo que se avisa al quitar un papel: si es de una baja, que puede volver a Pendientes sin soporte. */
const ADVERTENCIA_DE_QUITAR: Record<DuenoDeDocumento, string> = {
  baja: ' Si era el soporte de la baja, volverá a aparecer sin soporte en Pendientes.',
  compra: '',
  venta: '',
  traslado: '',
};

/** Quitar un papel, después de confirmar: queda en la auditoría. */
function usarQuitarDocumento(dueno: DuenoDeDocumento, id: () => string, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function quitar(documento: DocumentoDeRespaldo): Promise<void> {
    const nombre = `${NOMBRES_DE_CLASE_DE_DOCUMENTO[documento.clase]} ${documento.numero}`;
    const confirmado = await avisos.confirmar({
      titulo: 'Quitar el papel',
      mensaje: `¿Quitar «${nombre}»? Queda anotado en la auditoría.${ADVERTENCIA_DE_QUITAR[dueno]}`,
      textoConfirmar: 'Quitar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiDocumentosDeRespaldo.quitar(dueno, id(), documento.id)))) return;
    avisos.exito('Papel quitado.');
    await recargar();
  }

  return { quitar };
}

/**
 * El botón de la ventana sigue cargando hasta que termina todo (papel y foto), sin admitir un segundo envío. Cada vez
 * que se abre la ventana cuenta aparte: lo que aún viaja de la anterior no la bloquea ni la cierra.
 */
function usarAperturas() {
  const apertura = ref(0);
  const enViaje = ref<number | null>(null);
  const enviando = computed(() => enViaje.value === apertura.value);

  async function mientrasEnvia(accion: (sigueAbierta: () => boolean) => Promise<void>): Promise<void> {
    if (enviando.value) return;
    const esta = apertura.value;
    enViaje.value = esta;
    try {
      await accion(() => apertura.value === esta);
    } finally {
      if (enViaje.value === esta) enViaje.value = null;
    }
  }

  return { enviando, nuevaApertura: () => apertura.value++, mientrasEnvia };
}

/** A qué registro se agrega el papel, con sus archivos y lo que se hace al terminar. */
interface Destino {
  dueno: DuenoDeDocumento;
  duenoId: string;
  archivos: ReturnType<typeof usarArchivoDeDocumento>;
  recargar: () => Promise<void>;
}

/** Guarda el papel y, si se eligió un archivo, lo sube; `false` si el papel no se pudo guardar. */
function usarGuardarPapel() {
  const { errores, enviar } = usarFormulario();

  async function guardarPapel(destino: Destino, datos: DatosDeDocumento, archivo: File | null): Promise<boolean> {
    const { dueno, duenoId, archivos, recargar } = destino;
    let creado = '';
    const agregar = async () => (creado = (await apiDocumentosDeRespaldo.agregar(dueno, duenoId, datos)).id);
    if (!(await enviar(agregar))) return false;
    const nombre = `${NOMBRES_DE_CLASE_DE_DOCUMENTO[datos.clase]} ${datos.numero}`;
    usarAvisos().exito(`Se agregó: ${nombre}.`);
    if (archivo) await archivos.subirArchivo(creado, archivo, { duenoId, papelNuevo: nombre });
    else await recargar();
    return true;
  }

  return { errores, guardarPapel };
}

/** La ventana de un papel nuevo: lo agrega y, si se eligió un archivo, lo sube antes de cerrarse. */
function usarAgregarDocumento(dueno: DuenoDeDocumento, id: () => string, recargar: () => Promise<void>) {
  const { errores, guardarPapel } = usarGuardarPapel();
  const { enviando, nuevaApertura, mientrasEnvia } = usarAperturas();
  const archivos = usarArchivoDeDocumento(dueno, id, recargar);
  const edicion = ref<EdicionDeDocumento>(documentoNuevo());

  function abrir(): void {
    nuevaApertura();
    edicion.value = { ...documentoNuevo(), abierta: true };
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const datos = datosDeDocumento(edicion.value);
    if (!datos) return void (errores.value = erroresDeDocumento(edicion.value));
    await mientrasEnvia(async (sigueAbierta) => {
      // El dueño se fija al empezar: mientras esto viaja, la pantalla puede pasar a otro registro.
      const destino = { dueno, duenoId: id(), archivos, recargar };
      if ((await guardarPapel(destino, datos, edicion.value.archivo)) && sigueAbierta()) edicion.value.abierta = false;
    });
  }

  return { edicion, enviando, errores, abrir, guardar, ...archivos };
}

/** Agregar y quitar los documentos de respaldo de una compra, una venta, una baja o un traslado, con sus archivos. */
export function usarDocumentosDeRespaldo(dueno: DuenoDeDocumento, id: () => string, recargar: () => Promise<void>) {
  return { ...usarAgregarDocumento(dueno, id, recargar), ...usarQuitarDocumento(dueno, id, recargar) };
}
