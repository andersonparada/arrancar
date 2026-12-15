import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRepartos, type Reparto } from '../../servicios/repartos.api';
import { resumenDeAnulacionDeReparto, tituloDeReparto } from './detalles-de-reparto';

/** Lo escrito en la ventana de anular un reparto. */
export interface EdicionDeAnulacionDeReparto {
  abierta: boolean;
  motivo: string;
  reparto: Reparto | null;
}

const CERRADA: EdicionDeAnulacionDeReparto = { abierta: false, motivo: '', reparto: null };

/** Anular un reparto con su motivo: la ventana dice qué pasa con el costo; al salir bien recarga la lista. */
export function usarAnulacionDeReparto(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeReparto>({ ...CERRADA });
  const abrir = (reparto: Reparto) => {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', reparto };
  };

  async function guardar(): Promise<void> {
    const { reparto, motivo } = edicion.value;
    if (!reparto) return;
    if (!(await enviar(() => apiRepartos.anular(reparto.id, motivo.trim())))) return;
    avisos.exito(`${tituloDeReparto(reparto)} anulado: el costo volvió a la bolsa común.`);
    edicion.value = { ...CERRADA };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  const resumen = () => (edicion.value.reparto ? resumenDeAnulacionDeReparto(edicion.value.reparto) : '');
  return { edicion, enviando, errores, abrir, guardar, cerrar, resumen };
}
