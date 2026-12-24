import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmbargos } from '../../servicios/embargos.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import {
  datosDeResolucion,
  erroresDeResolucion,
  resolucionVacia,
  tituloDeResolucion,
  type EdicionDeResolucion,
} from './edicion-de-resolucion';
import type { VentanaDeLaOrden } from './usar-resoluciones';

export interface PartesDeLaOrden {
  ventana: Ref<VentanaDeLaOrden>;
  despues: () => Promise<void>;
}

const resumenDeLaResolucion = (edicion: EdicionDeResolucion): string =>
  `Se anota «${tituloDeResolucion({ ...datosDeResolucion(edicion) })}», recibida por ${edicion.recibidaPor.trim()}. Anotarla no mueve dinero ni cambia la orden por sí sola.`;

/** El formulario de una resolución nueva; `null` mientras no se está registrando. */
export function usarRegistroDeResolucion({ ventana, despues }: PartesDeLaOrden) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeResolucion | null>(null);

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    const id = ventana.value.descuento?.id;
    if (!actual || !id) return;
    errores.value = erroresDeResolucion(actual, fechaDeHoy());
    if (Object.keys(errores.value).length) return avisos.error('Revise los campos marcados.');
    const mensaje = resumenDeLaResolucion(actual);
    if (!(await avisos.confirmar({ titulo: 'Registrar resolución', mensaje }))) return;
    if (!(await enviar(() => apiEmbargos.registrarResolucion(id, datosDeResolucion(actual))))) return;
    avisos.exito('Resolución registrada.');
    edicion.value = null;
    await despues();
  }

  const empezar = () => {
    errores.value = {};
    edicion.value = resolucionVacia(fechaDeHoy());
  };
  const cancelar = () => (edicion.value = null);
  return { edicion, enviando, errores, empezar, cancelar, guardar };
}
