import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmbargos, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import {
  datosDeDevolucion,
  devolucionNueva,
  erroresDeDevolucion,
  resumenDeLaDevolucion,
  type EdicionDeDevolucion,
} from './edicion-de-devolucion';
import type { PartesDeLaOrden } from './usar-registro-de-resolucion';
import { ENLACE_A_LA_BANDEJA } from './resultado-por-autorizar';

/** Pedir que se le devuelva a la persona lo retenido; el máximo lo dice el servidor. */
export function usarDevolucion({
  ventana,
  despues,
  resumen,
}: PartesDeLaOrden & { resumen: Ref<ResumenDeResoluciones | null> }) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDevolucion>(devolucionNueva(null));
  const reiniciar = () => {
    errores.value = {};
    edicion.value = devolucionNueva(resumen.value);
  };

  async function solicitar(): Promise<void> {
    const { descuento, persona } = ventana.value;
    errores.value = erroresDeDevolucion(edicion.value, resumen.value?.porSolicitar ?? '0');
    if (!descuento || Object.keys(errores.value).length) return;
    const mensaje = resumenDeLaDevolucion(edicion.value, persona, resumen.value);
    if (!(await avisos.confirmar({ titulo: 'Pedir la devolución', mensaje }))) return;
    if (!(await enviar(() => apiEmbargos.solicitarDevolucion(descuento.id, datosDeDevolucion(edicion.value))))) return;
    avisos.exito('Devolución solicitada: todavía no se devuelve; la autoriza otra persona.', ENLACE_A_LA_BANDEJA);
    await despues();
  }

  return { edicion, enviando, errores, reiniciar, solicitar };
}
