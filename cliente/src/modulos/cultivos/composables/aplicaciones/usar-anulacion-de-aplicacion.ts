import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAplicaciones, type Aplicacion } from '../../servicios/aplicaciones.api';
import { numeroDeAplicacion, resumenDeAnulacionDeAplicacion } from './detalles-de-aplicacion';

/** Lo escrito en la ventana de anular una aplicación. */
export interface EdicionDeAnulacionDeAplicacion {
  abierta: boolean;
  motivo: string;
  aplicacion: Aplicacion | null;
}

const CERRADA: EdicionDeAnulacionDeAplicacion = { abierta: false, motivo: '', aplicacion: null };

/** Anular una aplicación con su motivo: la ventana dice qué pasa con la aplicación y su costo; al salir bien recarga la lista. */
export function usarAnulacionDeAplicacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeAplicacion>({ ...CERRADA });
  const abrir = (aplicacion: Aplicacion) => {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', aplicacion };
  };

  async function guardar(): Promise<void> {
    const { aplicacion, motivo } = edicion.value;
    if (!aplicacion) return;
    if (!(await enviar(() => apiAplicaciones.anular(aplicacion.id, motivo.trim())))) return;
    avisos.exito(`Aplicación ${numeroDeAplicacion(aplicacion)} anulada.`);
    edicion.value = { ...CERRADA };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  const resumen = () => (edicion.value.aplicacion ? resumenDeAnulacionDeAplicacion(edicion.value.aplicacion) : '');
  return { edicion, enviando, errores, abrir, guardar, cerrar, resumen };
}
