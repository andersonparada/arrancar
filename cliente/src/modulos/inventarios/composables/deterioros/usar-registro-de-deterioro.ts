import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDeterioros, type Deterioro } from '../../servicios/deterioros.api';
import { avisoDeRegistro } from './detalles-de-deterioro';
import {
  datosDeDeterioro,
  edicionDeDeterioroNueva,
  erroresDeDeterioro,
  type EdicionDeDeterioro,
} from './edicion-de-deterioro';
import { usarExistenciaSugerida } from './usar-existencia-sugerida';

/**
 * La ventana para registrar un deterioro o su reversión. El monto y la clase los calcula el servidor y se le dicen al
 * usuario al guardar, con la estimación que queda.
 */
export function usarRegistroDeDeterioro(alRegistrar: () => Promise<void> | void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDeterioro>({ ...edicionDeDeterioroNueva(), abierta: false });
  const existenciaActual = usarExistenciaSugerida(edicion);

  function abrir(): void {
    edicion.value = edicionDeDeterioroNueva();
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    errores.value = erroresDeDeterioro(edicion.value);
    if (Object.keys(errores.value).length) return;
    const salida: { deterioro?: Deterioro } = {};
    const aceptado = await enviar(async () => {
      salida.deterioro = await apiDeterioros.registrar(datosDeDeterioro(edicion.value));
    });
    if (!aceptado || !salida.deterioro) return;
    avisos.exito(avisoDeRegistro(salida.deterioro));
    edicion.value.abierta = false;
    await alRegistrar();
  }

  return { edicion, enviando, errores, abrir, guardar, existenciaActual };
}
