import { ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCuentasPorCobrar, type DocumentoPorCobrar } from '../servicios/cuentas-por-cobrar.api';
import { errorDelVencimiento } from './reglas-de-acciones';

/** Lee la ficha de un documento y la vuelve a leer si cambia el documento o después de una acción (`cargar`). */
export function usarFichaDelDocumento(documentoId: () => string) {
  const carga = usarCarga<DocumentoPorCobrar | null>(
    () => apiCuentasPorCobrar.obtener(documentoId()),
    null,
    'No se pudo cargar el documento.',
  );
  watch(documentoId, carga.cargar);
  return carga;
}

/** Envía el vencimiento y muestra los avisos del servidor (por ejemplo, que el cargo ya estaba saldado). */
async function enviarVencimiento(id: string, vencimiento: string): Promise<void> {
  const avisos = usarAvisos();
  const resultado = await apiCuentasPorCobrar.cambiarVencimiento(id, vencimiento);
  avisos.exito('Vencimiento cambiado.');
  resultado.avisos.forEach((aviso) => avisos.info(aviso));
}

/** Cambiar el vencimiento de un cargo, en una ventana con la fecha. */
export function usarCambioDeVencimiento(ficha: () => DocumentoPorCobrar | null, alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref({ abierta: false, vencimiento: '' });
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  async function cambiar(): Promise<void> {
    const documento = ficha();
    if (!documento) return;
    const error = errorDelVencimiento(edicion.value.vencimiento, documento.fechaEmision);
    errores.value = error ? { vencimiento: error } : {};
    if (error || !(await enviar(() => enviarVencimiento(documento.id, edicion.value.vencimiento)))) return;
    cerrar();
    await alTerminar();
  }

  const abrir = (): void => {
    edicion.value = { abierta: true, vencimiento: ficha()?.vencimiento ?? '' };
    errores.value = {};
  };
  return { edicion, enviando, errores, abrir, cerrar, cambiar };
}
