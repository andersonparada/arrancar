import { computed, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDocumentos, type DocumentoEnLista } from '../../servicios/documentos.api';
import { apiRetenciones } from '../../servicios/retenciones.api';
import { VENTANA_DE_INFORME } from '../../textos-de-retenciones';
import {
  conClienteInformado,
  conElDocumentoEscogido,
  consultaDeDocumentosDelCliente,
  datosDeRetencionInformada,
  documentosQueAdmiten,
  edicionInformadaAbierta,
  edicionInformadaVacia,
  erroresDeRetencionInformada,
  type EdicionDeRetencionInformada,
} from './edicion-de-retencion-informada';

type Edicion = Ref<EdicionDeRetencionInformada>;

/** Pide los documentos del cliente; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticionDeDocumentos(edicion: Edicion, texto: Ref<string>) {
  const documentos = ref<DocumentoEnLista[]>([]);
  const cargando = ref(false);
  const fallo = ref(false);
  let ultima = 0;

  async function buscar(): Promise<void> {
    const { clienteId, abierta, origen, documentoId } = edicion.value;
    const peticion = ++ultima;
    if (!abierta || origen !== 'documento' || !clienteId) {
      documentos.value = [];
      return;
    }
    cargando.value = true;
    fallo.value = false;
    try {
      const pagina = await apiDocumentos.listar(consultaDeDocumentosDelCliente(clienteId, texto.value));
      const nuevos = documentosQueAdmiten(pagina.elementos);
      if (peticion === ultima) documentos.value = conElDocumentoEscogido(documentos.value, nuevos, documentoId);
    } catch {
      if (peticion === ultima) fallo.value = true;
    }
    if (peticion === ultima) cargando.value = false;
  }

  return { documentos, cargando, fallo, buscar };
}

/** Los documentos del cliente escogido, para que el usuario ponga la retención sobre uno. */
function usarDocumentosDelCliente(edicion: Edicion) {
  const texto = ref('');
  const { documentos, cargando, fallo, buscar } = usarPeticionDeDocumentos(edicion, texto);
  watch(
    () => [edicion.value.clienteId, edicion.value.origen, edicion.value.abierta],
    () => {
      // Si había algo escrito, vaciarlo ya dispara la búsqueda; si no, se busca directo.
      if (texto.value) texto.value = '';
      else void buscar();
    },
  );
  alDejarDeEscribir(texto, buscar);
  return reactive({ documentos, texto, cargando, fallo, buscar });
}

/** La ventana: abrirla limpia, cerrarla y cambiar de cliente. */
function usarVentana(errores: Ref<Record<string, string>>) {
  const edicion = ref<EdicionDeRetencionInformada>(edicionInformadaVacia());
  return {
    edicion,
    abrir: (): void => {
      edicion.value = edicionInformadaAbierta();
      errores.value = {};
    },
    cerrar: (): void => {
      edicion.value.abierta = false;
    },
    escogerCliente: (id: string): void => {
      edicion.value = conClienteInformado(edicion.value, id);
    },
  };
}

/** La ventana de informar una retención que el cliente practicó, de un documento o de un saldo inicial. */
export function usarInformarRetencion(alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const { edicion, abrir, cerrar, escogerCliente } = usarVentana(errores);
  const busqueda = usarDocumentosDelCliente(edicion);

  async function guardar(): Promise<void> {
    errores.value = erroresDeRetencionInformada(edicion.value);
    if (Object.keys(errores.value).length > 0) return;
    let delServidor: string[] = [];
    const bien = await enviar(async () => {
      delServidor = (await apiRetenciones.informar(datosDeRetencionInformada(edicion.value))).avisos;
    });
    if (!bien) return;
    cerrar();
    usarAvisos().exito(VENTANA_DE_INFORME.exito);
    delServidor.forEach((aviso) => usarAvisos().info(aviso));
    await alTerminar();
  }

  const abierta = computed(() => edicion.value.abierta);
  return { edicion, enviando, errores, busqueda, abierta, abrir, cerrar, escogerCliente, guardar };
}
