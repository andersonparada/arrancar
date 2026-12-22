import { computed, onMounted, ref } from 'vue';
import { apiConfiguracion, type VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import { apiCuentasParaConfigurar, type CuentaParaConfigurar } from '../../servicios/cuentas-para-configurar.api';
import {
  CLAVE_CUENTA_OTROS_INGRESOS,
  CLAVE_SUBPRODUCTO_APARTE,
  cuentasParaOtrosIngresos,
  motivoDelFalloDeLasCuentas,
  type FalloDeLasCuentas,
} from './reglas-de-subproducto-tras-cierre';

const efectivoDe = (variables: VariableConfiguracion[], clave: string): unknown =>
  variables.find((variable) => variable.clave === clave)?.efectivo;

/** Lo que el editor del subproducto con el ciclo cerrado necesita de sus variables hermanas: si hay cuenta y qué hace el subproducto suelto. */
export function usarContextoDeSubproductos() {
  const variables = ref<VariableConfiguracion[]>([]);
  onMounted(async () => {
    try {
      variables.value = await apiConfiguracion.listar();
    } catch {
      variables.value = [];
    }
  });
  return {
    conCuenta: computed(() => !!efectivoDe(variables.value, CLAVE_CUENTA_OTROS_INGRESOS)),
    subproductoAparte: computed(() => efectivoDe(variables.value, CLAVE_SUBPRODUCTO_APARTE)),
  };
}

/** Las cuentas que se pueden elegir para otros ingresos; si no se pueden leer, `fallo` dice por qué (permiso, módulo apagado o red). */
export function usarCuentasParaOtrosIngresos() {
  const cuentas = ref<CuentaParaConfigurar[]>([]);
  const cargando = ref(true);
  const fallo = ref<FalloDeLasCuentas | null>(null);
  onMounted(async () => {
    try {
      cuentas.value = await apiCuentasParaConfigurar.listar();
    } catch (error) {
      fallo.value = motivoDelFalloDeLasCuentas(error);
    } finally {
      cargando.value = false;
    }
  });
  return { opciones: computed(() => cuentasParaOtrosIngresos(cuentas.value)), cargando, fallo };
}
