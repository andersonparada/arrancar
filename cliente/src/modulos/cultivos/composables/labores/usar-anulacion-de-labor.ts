import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLabores, type Labor } from '../../servicios/labores.api';
import { numeroDeLabor, resumenDeAnulacionDeLabor } from './detalles-de-labor';

/** Lo escrito en la ventana de anular una labor. */
export interface EdicionDeAnulacionDeLabor {
  abierta: boolean;
  motivo: string;
  labor: Labor | null;
}

const CERRADA: EdicionDeAnulacionDeLabor = { abierta: false, motivo: '', labor: null };

/** Anular una labor con su motivo: la ventana dice qué pasa con la labor y su costo; al salir bien recarga la lista. */
export function usarAnulacionDeLabor(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeLabor>({ ...CERRADA });
  const abrir = (labor: Labor) => {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', labor };
  };

  async function guardar(): Promise<void> {
    const { labor, motivo } = edicion.value;
    if (!labor) return;
    if (!(await enviar(() => apiLabores.anular(labor.id, motivo.trim())))) return;
    avisos.exito(`Labor ${numeroDeLabor(labor)} anulada.`);
    edicion.value = { ...CERRADA };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  const resumen = () => (edicion.value.labor ? resumenDeAnulacionDeLabor(edicion.value.labor) : '');
  return { edicion, enviando, errores, abrir, guardar, cerrar, resumen };
}
