import { reactive, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCuentasPorCobrar, type CondicionesDeCredito } from '../servicios/cuentas-por-cobrar.api';
import {
  cambioDeCondiciones,
  edicionDeCondicionesVacia,
  edicionDesdeCondiciones,
  erroresDeCondiciones,
} from './condiciones-de-credito';

/** La ventana para cambiar las condiciones; guarda aparte del formulario del cliente y deja el resultado en `datos`. */
function usarEdicionDeCondiciones(datos: Ref<CondicionesDeCredito | null>, clienteId: () => string) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = reactive(edicionDeCondicionesVacia());

  async function guardar(): Promise<void> {
    errores.value = erroresDeCondiciones(edicion);
    if (Object.keys(errores.value).length > 0) return;
    const cambio = cambioDeCondiciones(edicion);
    const guardado = () => apiCuentasPorCobrar.guardarCondiciones(clienteId(), cambio);
    if (!(await enviar(async () => (datos.value = await guardado())))) return;
    edicion.abierta = false;
    usarAvisos().exito('Condiciones de crédito guardadas.');
  }

  return {
    edicion,
    errores,
    enviando,
    guardar,
    cerrar: () => (edicion.abierta = false),
    abrir: () => {
      if (datos.value) Object.assign(edicion, edicionDesdeCondiciones(datos.value));
      errores.value = {};
    },
  };
}

/** Las condiciones de crédito del cliente en la empresa activa y la ventana para cambiarlas. */
export function usarCondicionesDeCredito(clienteId: () => string) {
  const { puede } = usarSesion();
  // Leerlas pide el permiso de ver documentos por cobrar; sin él la sección queda vacía, sin avisos de error.
  const carga = usarCarga<CondicionesDeCredito | null>(
    async () =>
      puede('cuentas-por-cobrar.documentos.ver') ? apiCuentasPorCobrar.obtenerCondiciones(clienteId()) : null,
    null,
    'No se pudieron cargar las condiciones de crédito del cliente.',
  );
  watch(clienteId, carga.cargar);
  return { ...carga, ...usarEdicionDeCondiciones(carga.datos, clienteId) };
}
