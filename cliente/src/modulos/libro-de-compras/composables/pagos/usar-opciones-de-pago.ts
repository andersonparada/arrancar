import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiPagos, type OpcionesDePago, type SentidoDelPago } from '../../servicios/pagos.api';
import { VARIABLE_DE_AL_CERRAR_EL_ANIO } from '../../textos-de-compras-pagadas';

/** Los módulos de la sesión que cambian las preguntas del pago. */
export function usarModulosDelPago() {
  const sesion = usarSesion();
  return {
    conBancos: sesion.moduloActivo('bancos'),
    conVentas: sesion.moduloActivo('cuentas-por-cobrar'),
    conContabilidad: sesion.moduloActivo('contabilidad'),
    alCerrarElAnio: sesion.config<string>(VARIABLE_DE_AL_CERRAR_EL_ANIO, 'impide'),
  };
}

/**
 * Lo que las preguntas necesitan de la empresa (tipo de persona y movimientos de Bancos). Solo se pide cuando
 * `activas` es verdadero; si falla, queda vacío y el servidor explica al guardar.
 */
export function usarOpcionesDePago(activas: MaybeRefOrGetter<boolean>, sentido: MaybeRefOrGetter<SentidoDelPago>) {
  const datos = ref<OpcionesDePago | null>(null);
  watch(
    () => [toValue(activas), toValue(sentido)] as const,
    async ([pedir, cual]) => {
      if (pedir) datos.value = await apiPagos.opciones(cual).catch(() => null);
    },
    { immediate: true },
  );
  return computed<OpcionesDePago>(() => datos.value ?? { tipoDePersona: null, movimientos: [] });
}
