import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAsignaciones, type Asignacion } from '../../servicios/asignaciones.api';
import { numeroDeAsignacion, resumenDeAnulacionDeAsignacion } from './detalles-de-asignacion';

/** Lo escrito en la ventana de anular una asignación. */
export interface EdicionDeAnulacionDeAsignacion {
  abierta: boolean;
  motivo: string;
  asignacion: Asignacion | null;
}

const CERRADA: EdicionDeAnulacionDeAsignacion = { abierta: false, motivo: '', asignacion: null };

/** Anular una asignación con su motivo: la ventana dice qué pasa con el costo; al salir bien recarga la lista. */
export function usarAnulacionDeAsignacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeAsignacion>({ ...CERRADA });
  const abrir = (asignacion: Asignacion) => {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', asignacion };
  };

  async function guardar(): Promise<void> {
    const { asignacion, motivo } = edicion.value;
    if (!asignacion) return;
    if (!(await enviar(() => apiAsignaciones.anular(asignacion.id, motivo.trim())))) return;
    const destino =
      asignacion.origen === 'renta_en_especie' ? 'el mes se puede devengar de nuevo' : 'el costo volvió a la bandeja';
    avisos.exito(`Asignación ${numeroDeAsignacion(asignacion)} anulada: ${destino}.`);
    edicion.value = { ...CERRADA };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  const resumen = () => (edicion.value.asignacion ? resumenDeAnulacionDeAsignacion(edicion.value.asignacion) : '');
  return { edicion, enviando, errores, abrir, guardar, cerrar, resumen };
}
