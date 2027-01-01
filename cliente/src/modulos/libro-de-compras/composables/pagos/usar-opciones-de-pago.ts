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

/** Lo que las preguntas necesitan de la empresa, con el estado de haberlo pedido y cómo volver a pedirlo. */
export interface OpcionesDelPago extends Omit<OpcionesDePago, 'tipoDePersona'> {
  /** `undefined` mientras no se sepa; `null`, que la empresa no lo ha indicado. */
  tipoDePersona: OpcionesDePago['tipoDePersona'] | undefined;
  /** No se pudo traer del servidor. */
  fallo: boolean;
  /** Lo que se buscó para la lista de movimientos que se ve. */
  buscado: string;
  buscar: (texto: string) => void;
  reintentar: () => void;
}

const SIN_DATOS = { tipoDePersona: undefined, movimientos: [], hayMas: false, sinAccesoAlBanco: false };

/** Una respuesta atrasada no pisa a una petición más nueva. */
function usarPeticionDeOpciones(sentido: MaybeRefOrGetter<SentidoDelPago>) {
  const datos = ref<OpcionesDePago | null>(null);
  const fallo = ref(false);
  const buscado = ref('');
  let ultima = 0;

  async function pedir(texto: string): Promise<void> {
    const peticion = ++ultima;
    const respuesta = await apiPagos.opciones(toValue(sentido), texto).catch(() => null);
    if (peticion !== ultima) return;
    fallo.value = !respuesta;
    if (!respuesta) return;
    datos.value = respuesta;
    buscado.value = texto;
  }
  const olvidar = (): void => {
    datos.value = null;
    fallo.value = false;
    buscado.value = '';
  };
  return { datos, fallo, buscado, pedir, olvidar };
}

/** Solo se pide cuando `activas` es verdadero. */
export function usarOpcionesDePago(activas: MaybeRefOrGetter<boolean>, sentido: MaybeRefOrGetter<SentidoDelPago>) {
  const { datos, fallo, buscado, pedir, olvidar } = usarPeticionDeOpciones(sentido);
  watch(
    () => [toValue(activas), toValue(sentido)] as const,
    async ([pedirlas, cual], anterior) => {
      if (anterior?.[1] !== cual) olvidar();
      if (pedirlas) await pedir('');
    },
    { immediate: true },
  );
  const buscar = (texto: string) => void pedir(texto);
  const reintentar = () => void pedir('');
  return computed<OpcionesDelPago>(() => ({
    ...(datos.value ?? SIN_DATOS),
    ...{ fallo: fallo.value, buscado: buscado.value, buscar, reintentar },
  }));
}
