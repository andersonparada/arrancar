import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiBajas, type Baja, type TipoDeActa } from '../../servicios/bajas.api';
import {
  avisoDeSubida,
  mensajeDeAnulacionDeBaja,
  mensajeDeErrorDeSubida,
  problemaDelArchivoDeBaja,
} from './edicion-del-acta';

type Documento = 'acta' | 'denuncia';

/** Sube el acta firmada (con su tipo) o la denuncia y guarda la baja que devuelve el servidor. */
function enviarDocumento(
  baja: Baja,
  documento: Documento,
  envio: { archivo: File; tipo: TipoDeActa | null },
): Promise<Baja> {
  const { archivo, tipo } = envio;
  return documento === 'acta' && tipo
    ? apiBajas.subirActa(baja.id, archivo, tipo)
    : apiBajas.subirDenuncia(baja.id, archivo);
}

/** Lo primero que se corrige del archivo o del tipo de acta, antes de molestar al servidor. */
function problemaDeLaSubida(documento: Documento, archivo: File, tipo: TipoDeActa | null): string | undefined {
  const delArchivo = problemaDelArchivoDeBaja(archivo);
  if (delArchivo) return delArchivo;
  return documento === 'acta' && !tipo ? 'Elija si el acta es administrativa o notarial antes de subirla.' : undefined;
}

/** Sube el acta firmada y la denuncia; guarda la baja que devuelve el servidor y avisa. */
function usarDocumentosDeBaja(baja: Ref<Baja | null>) {
  const avisos = usarAvisos();
  const enviando = ref(false);
  const tipoDeActa = ref<TipoDeActa | null>(null);
  const error = ref<string>();

  async function subir(documento: Documento, archivo: File): Promise<void> {
    const actual = baja.value;
    if (!actual) return;
    const tipo = tipoDeActa.value ?? actual.tipoDeActa;
    error.value = problemaDeLaSubida(documento, archivo, tipo);
    if (error.value) return;
    const reemplaza = documento === 'acta' ? actual.tieneActa : actual.tieneDenuncia;
    enviando.value = true;
    try {
      baja.value = await enviarDocumento(actual, documento, { archivo, tipo });
      avisos.exito(avisoDeSubida(documento, reemplaza));
    } catch (causa) {
      // Todo rechazo se dice en la tarjeta (incluidos los que traen detalles, como un PDF con formularios).
      error.value = mensajeDeErrorDeSubida(causa);
    } finally {
      enviando.value = false;
    }
  }

  return { tipoDeActa, error, enviando, subir };
}

/** La anulación de la baja: pide el motivo con lo que pasará y recarga el acta. */
function usarAnulacionDeBaja(baja: Ref<Baja | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const motivo = ref('');
  const texto = computed(() => (baja.value ? mensajeDeAnulacionDeBaja(baja.value) : ''));

  function pedir(): void {
    motivo.value = '';
    errores.value = {};
    abierta.value = true;
  }

  async function confirmar(): Promise<void> {
    const actual = baja.value;
    if (!actual || !(await enviar(() => apiBajas.anular(actual.id, motivo.value.trim())))) return;
    abierta.value = false;
    avisos.exito('Baja anulada. El activo volvió a estar en uso.');
    await recargar();
  }

  return { abierta, motivo, texto, enviando, errores, pedir, confirmar, cerrar: () => (abierta.value = false) };
}

/** El acta de una baja o venta: para verla, imprimirla (`imprimir`), subir su firmada y su denuncia, o anularla. */
export function usarActaDeBaja(bajaId: string) {
  const {
    datos: baja,
    cargando,
    cargar,
  } = usarCarga(() => apiBajas.obtener(bajaId), null as Baja | null, 'No se pudo cargar el acta.');
  const documentos = usarDocumentosDeBaja(baja);
  const anulacion = usarAnulacionDeBaja(baja, cargar);
  const direccion = (documento: Documento): string => apiBajas.direccionDelDocumento(bajaId, documento);
  return { baja, cargando, documentos, anulacion, direccion, imprimir: (): void => window.print() };
}
