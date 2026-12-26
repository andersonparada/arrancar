import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import {
  apiDocumentosDeRespaldo,
  type DocumentoDeRespaldo,
  type DuenoDeDocumento,
} from '../../servicios/documentos-de-respaldo.api';
import { datosDeDocumento, documentoNuevo, erroresDeDocumento, type EdicionDeDocumento } from './edicion-de-documento';
import { NOMBRES_DE_CLASE_DE_DOCUMENTO } from './textos-de-salidas';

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

/** Subir o reemplazar el archivo de un papel; `enCurso` es el id del papel que se está enviando. */
function usarArchivoDeDocumento(dueno: DuenoDeDocumento, id: () => string, recargar: () => Promise<void>) {
  const subida = usarSubidaDeDocumento(
    (documentoId, archivo) => apiDocumentosDeRespaldo.subirArchivo(dueno, { id: id(), documentoId }, archivo),
    recargar,
    'Archivo guardado.',
  );
  return {
    enCurso: subida.enCurso,
    subirArchivo: subida.subir,
    direccion: (documento: DocumentoDeRespaldo) => apiDocumentosDeRespaldo.direccionDelArchivo(dueno, id(), documento),
  };
}

/** La ventana de un papel nuevo: lo agrega y, si se eligió un archivo, lo sube enseguida. */
function usarAgregarDocumento(dueno: DuenoDeDocumento, id: () => string, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const archivos = usarArchivoDeDocumento(dueno, id, recargar);
  const edicion = ref<EdicionDeDocumento>(documentoNuevo());

  function abrir(): void {
    edicion.value = { ...documentoNuevo(), abierta: true };
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const datos = datosDeDocumento(edicion.value);
    if (!datos) return void (errores.value = erroresDeDocumento(edicion.value));
    const { archivo } = edicion.value;
    let creado = '';
    const agregar = async () => (creado = (await apiDocumentosDeRespaldo.agregar(dueno, id(), datos)).id);
    if (!(await enviar(agregar))) return;
    usarAvisos().exito(`Se agregó: ${NOMBRES_DE_CLASE_DE_DOCUMENTO[datos.clase]} ${datos.numero}.`);
    edicion.value.abierta = false;
    await recargar();
    if (archivo) await archivos.subirArchivo(creado, archivo);
  }

  return { edicion, enviando, errores, abrir, guardar, ...archivos };
}

/** Agregar y quitar los documentos de respaldo de una compra, una venta, una baja o un traslado, con sus archivos. */
export function usarDocumentosDeRespaldo(dueno: DuenoDeDocumento, id: () => string, recargar: () => Promise<void>) {
  return { ...usarAgregarDocumento(dueno, id, recargar), ...usarQuitarDocumento(dueno, id, recargar) };
}
