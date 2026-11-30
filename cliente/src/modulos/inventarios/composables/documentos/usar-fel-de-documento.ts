import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDocumentos, type Documento } from '../../servicios/documentos.api';
import { datosDeFel, erroresDeFel, felVacia, type EdicionDeFel } from './edicion-de-salida-especial';

export interface EdicionDeFelAbierta extends EdicionDeFel {
  abierta: boolean;
}

/** La ventana abierta con lo que el documento ya tiene anotado, para corregirlo en vez de empezar de cero. */
const ventanaAbierta = (documento: Documento | null): EdicionDeFelAbierta => ({
  abierta: true,
  serieFel: documento?.serieFel ?? '',
  numeroFel: documento?.numeroFel ?? '',
  autorizacionFel: documento?.autorizacionFel ?? '',
});

/** Anotar o corregir la FEL de una salida especial desde su ficha: parte de lo anotado y guarda en el servidor. */
export function usarFelDeDocumento(documento: Ref<Documento | null>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeFelAbierta>({ abierta: false, ...felVacia() });

  async function guardar(): Promise<void> {
    if (!documento.value) return;
    errores.value = erroresDeFel(edicion.value);
    if (Object.keys(errores.value).length) return;
    const id = documento.value.id;
    const aceptado = await enviar(async () => {
      documento.value = await apiDocumentos.anotarFel(id, datosDeFel(edicion.value));
    });
    if (!aceptado) return;
    edicion.value.abierta = false;
    avisos.exito('Factura FEL anotada.');
  }

  const abrir = () => {
    errores.value = {};
    edicion.value = ventanaAbierta(documento.value);
  };
  return { edicion, enviando, errores, abrir, guardar };
}
