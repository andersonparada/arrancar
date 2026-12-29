import { computed, ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiIntereses, type InteresesDelCliente } from '../../servicios/intereses.api';
import { prioridadesDelPago } from './edicion-de-intereses';

/** Con el interés apagado o sin permiso no se pide ni se muestra nada. */
export function usarVerIntereses() {
  const sesion = usarSesion();
  return computed(
    () =>
      sesion.config('cuentas-por-cobrar.funciones.intereses', false) &&
      sesion.puede('cuentas-por-cobrar.intereses.ver'),
  );
}

/** El interés estimado de hoy del cliente elegido; si no se puede traer, no se muestra. */
export function usarResumenDeIntereses(clienteId: Ref<string | null>) {
  const visible = usarVerIntereses();
  const intereses = ref<InteresesDelCliente | null>(null);
  let ultimo = 0;

  async function cargar(id: string | null): Promise<void> {
    const peticion = ++ultimo;
    intereses.value = null;
    if (!id || !visible.value) return;
    const respuesta = await apiIntereses.delCliente(id).catch(() => null);
    if (peticion === ultimo) intereses.value = respuesta;
  }

  watch(clienteId, cargar, { immediate: true });
  return { intereses };
}

/** Lo mismo al cobrar, con el orden en que conviene repartir el pago. */
export function usarInteresesAlCobrar(clienteId: Ref<string | null>) {
  const { intereses } = usarResumenDeIntereses(clienteId);
  return {
    datos: intereses,
    prioridades: computed(() =>
      intereses.value ? prioridadesDelPago(intereses.value.cargos, intereses.value.documentosDeInteres) : {},
    ),
  };
}
