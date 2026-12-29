import { computed, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { abrirArchivo } from '@/modulos/core/utilidades/archivos';
import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { apiIntereses, type EstadoDeIntereses, type PactoDeInteres } from '../../servicios/intereses.api';
import { problemaDelPacto } from './edicion-de-intereses';
import { pactoEnBlanco, solicitudDelPacto, type PactoEnEdicion } from './pacto-en-edicion';

/** Sube el pacto firmado y deja su identificador en lo escrito; si el archivo no sirve, dice por qué. */
function usarArchivoDelPacto(edicion: PactoEnEdicion, formulario: ReturnType<typeof usarFormulario>) {
  const avisos = usarAvisos();
  return async (archivo: File): Promise<void> => {
    const problema = problemaDelDocumento(archivo, PDF_O_FOTO);
    edicion.archivoId = '';
    if (problema) return void avisos.error(problema);
    await formulario.enviar(async () => {
      edicion.archivoId = (await apiIntereses.subirPacto(archivo)).archivoId;
    });
  };
}

/** La ventana para registrar el pacto firmado de un cliente. */
function usarRegistroDePacto(clienteId: () => string, alGuardar: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const abierta = ref(false);
  const edicion = reactive(pactoEnBlanco());

  const elegirArchivo = usarArchivoDelPacto(edicion, formulario);
  const cerrar = () => void (abierta.value = false);

  function abrir(tasaPropuesta: number | null): void {
    Object.assign(edicion, pactoEnBlanco(tasaPropuesta));
    formulario.errores.value = {};
    abierta.value = true;
  }

  async function guardar(referencia: EstadoDeIntereses['referencia']): Promise<void> {
    avisos.cerrarErrores();
    const problema = problemaDelPacto(edicion, referencia);
    if (problema) return void avisos.error(problema);
    if (!(await formulario.enviar(() => apiIntereses.registrarPacto(solicitudDelPacto(clienteId(), edicion))))) return;
    abierta.value = false;
    avisos.exito('El pacto quedó registrado.');
    await alGuardar();
  }

  const { enviando, errores } = formulario;
  return reactive({ abierta, edicion, enviando, errores, abrir, cerrar, elegirArchivo, guardar });
}

/** La ventana para dar por terminado un pacto: deja de regir para las ventas desde hoy. */
function usarTerminoDePacto(alGuardar: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const pacto = ref<PactoDeInteres | null>(null);
  const edicion = reactive({ motivo: '' });
  const abierta = computed(() => pacto.value !== null);
  const cerrar = () => void (pacto.value = null);

  function abrir(elegido: PactoDeInteres): void {
    edicion.motivo = '';
    formulario.errores.value = {};
    pacto.value = elegido;
  }

  async function guardar(): Promise<void> {
    const id = pacto.value?.id;
    if (!id || !(await formulario.enviar(() => apiIntereses.terminarPacto(id, edicion.motivo)))) return;
    cerrar();
    avisos.exito('El pacto quedó terminado.');
    await alGuardar();
  }

  const { enviando, errores } = formulario;
  return reactive({ abierta, edicion, enviando, errores, abrir, cerrar, guardar });
}

/** Los pactos de un cliente: verlos con su documento firmado, registrar uno nuevo y terminarlo. */
export function usarPactosDeInteres(clienteId: () => string, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const carga = usarCarga<PactoDeInteres[]>(
    () => apiIntereses.pactos(clienteId()),
    [],
    'No se pudieron cargar los pactos.',
  );
  const recargar = async () => void (await Promise.all([carga.cargar(), alCambiar()]));

  async function abrirDocumento(id: string): Promise<void> {
    try {
      abrirArchivo(await apiIntereses.archivoDelPacto(id));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir el documento.');
    }
  }

  return reactive({
    ...carga,
    abrirDocumento,
    registro: usarRegistroDePacto(clienteId, recargar),
    termino: usarTerminoDePacto(recargar),
  });
}
