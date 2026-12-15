import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCargosDeDepreciacion, type CargoDeDepreciacion } from '../../servicios/cargos-de-depreciacion.api';
import { resumenDeAnulacionDeCargo, tituloDeCargo } from './detalles-de-cargo';

/** Lo escrito en la ventana de anular un cargo. */
export interface EdicionDeAnulacionDeCargo {
  abierta: boolean;
  motivo: string;
  cargo: CargoDeDepreciacion | null;
}

const CERRADA: EdicionDeAnulacionDeCargo = { abierta: false, motivo: '', cargo: null };

/** Anular un cargo con su motivo: la ventana dice qué pasa con el costo; al salir bien recarga la lista. */
export function usarAnulacionDeCargo(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeCargo>({ ...CERRADA });
  const abrir = (cargo: CargoDeDepreciacion) => {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', cargo };
  };

  async function guardar(): Promise<void> {
    const { cargo, motivo } = edicion.value;
    if (!cargo) return;
    if (!(await enviar(() => apiCargosDeDepreciacion.anular(cargo.id, motivo.trim())))) return;
    avisos.exito(`Cargo de ${tituloDeCargo(cargo)} anulado.`);
    edicion.value = { ...CERRADA };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  const resumen = () => (edicion.value.cargo ? resumenDeAnulacionDeCargo(edicion.value.cargo) : '');
  return { edicion, enviando, errores, abrir, guardar, cerrar, resumen };
}
