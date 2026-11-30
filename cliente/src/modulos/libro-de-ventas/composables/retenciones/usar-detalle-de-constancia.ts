import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { quitarErrorAlCambiar, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { apiConstancias, type ConstanciaConRetenciones } from '../../servicios/constancias.api';
import { VENTANA_DE_ANULACION_DE_CONSTANCIA, VENTANA_DE_CONSTANCIAS } from '../../textos-de-retenciones';
import { REGLAS_DEL_ARCHIVO_DE_CONSTANCIA } from './edicion-de-constancia';

type Constancia = Ref<ConstanciaConRetenciones | null>;

/** Trae la constancia con sus retenciones. */
function usarLectura() {
  const constancia: Constancia = ref(null);
  const cargando = ref(false);
  async function abrir(id: string): Promise<void> {
    cargando.value = true;
    try {
      constancia.value = await apiConstancias.obtener(id);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo abrir la constancia.');
    } finally {
      cargando.value = false;
    }
  }
  return { constancia, cargando, abrir };
}

/** Sube el PDF o la foto (la revisa antes) y vuelve a leer la constancia. */
function usarArchivo(constancia: Constancia, alSubir: (id: string) => Promise<void>) {
  const subiendo = ref(false);
  const errorDelArchivo = ref('');

  async function subir(archivo: File): Promise<void> {
    const problema = problemaDelDocumento(archivo, REGLAS_DEL_ARCHIVO_DE_CONSTANCIA);
    errorDelArchivo.value = problema ?? '';
    if (!constancia.value || problema) return;
    const { id } = constancia.value;
    subiendo.value = true;
    try {
      await apiConstancias.subirArchivo(id, archivo);
      usarAvisos().exito(VENTANA_DE_CONSTANCIAS.exitoDeArchivo);
      await alSubir(id);
    } catch (error) {
      errorDelArchivo.value = error instanceof Error ? error.message : 'No se pudo subir el archivo.';
    } finally {
      subiendo.value = false;
    }
  }
  return { subiendo, errorDelArchivo, subir };
}

function avisarLaAnulacion(avisosDelServidor: readonly string[]): void {
  usarAvisos().exito(VENTANA_DE_ANULACION_DE_CONSTANCIA.exito);
  avisosDelServidor.forEach((aviso) => usarAvisos().info(aviso));
}

/** Anular la constancia con su motivo; al terminar bien, cierra y avisa. */
function usarAnulacion(constancia: Constancia, alAnular: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const motivo = ref('');
  const anulando = ref(false);
  quitarErrorAlCambiar(errores, 'motivo', () => motivo.value);
  function pedir(): void {
    motivo.value = '';
    errores.value = {};
    anulando.value = true;
  }

  async function anular(): Promise<void> {
    if (!motivo.value.trim()) errores.value = { motivo: 'Diga el motivo, en pocas palabras.' };
    if (!constancia.value || !motivo.value.trim()) return;
    const { id } = constancia.value;
    let delServidor: string[] = [];
    const bien = await enviar(async () => {
      delServidor = (await apiConstancias.anular(id, motivo.value.trim())).avisos;
    });
    if (!bien) return;
    constancia.value = null;
    avisarLaAnulacion(delServidor);
    await alAnular();
  }

  return { motivo, anulando, enviando, errores, pedir, anular, cancelar: () => (anulando.value = false) };
}

/** La ventana de una constancia: sus retenciones, su archivo y anularla (con motivo). */
export function usarDetalleDeConstancia(alCambiar: () => Promise<void>) {
  const { constancia, cargando, abrir } = usarLectura();
  const archivo = usarArchivo(constancia, async (id) => {
    await Promise.all([abrir(id), alCambiar()]);
  });
  const anulacion = usarAnulacion(constancia, alCambiar);
  const direccionDelArchivo = computed(() =>
    constancia.value ? apiConstancias.direccionDelArchivo(constancia.value.id) : '',
  );

  function cerrar(): void {
    constancia.value = null;
    anulacion.anulando.value = false;
  }

  async function abrirOtra(id: string): Promise<void> {
    anulacion.anulando.value = false;
    archivo.errorDelArchivo.value = '';
    await abrir(id);
  }

  return { constancia, cargando, direccionDelArchivo, archivo, anulacion, abrir: abrirOtra, cerrar };
}
