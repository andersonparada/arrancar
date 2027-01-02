import { computed, getCurrentScope, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  apiPagos,
  type MovimientoDisponible,
  type OpcionesDePago,
  type SentidoDelPago,
} from '../../servicios/pagos.api';
import { VARIABLE_DE_AL_CERRAR_EL_ANIO } from '../../textos-de-compras-pagadas';

export const ESPERA_AL_BUSCAR = 300;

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
export interface OpcionesDelPago extends Omit<OpcionesDePago, 'tipoDePersona' | 'dineroGuardado'> {
  /** `undefined` mientras no se sepa; `null`, que la empresa no lo ha indicado. */
  tipoDePersona: OpcionesDePago['tipoDePersona'] | undefined;
  dineroGuardado?: OpcionesDePago['dineroGuardado'] | undefined;
  /** No se pudo traer nada del servidor. */
  fallo: boolean;
  /** Falló la última búsqueda: se conserva lo que ya se había traído. */
  falloDeBusqueda: boolean;
  /** Lo que se buscó para la lista de movimientos que se ve. */
  buscado: string;
  /** El proveedor con que se trajo la lista: los avisos de sus cheques son respecto de él. */
  proveedorDeLaLista?: string | undefined;
  buscar: (texto: string) => void;
  reintentar: () => void;
  /** El movimiento que el pago que se corrige ya tiene: no sale entre los disponibles. */
  yaTiene?: MovimientoDisponible | undefined;
}

const SIN_DATOS = { tipoDePersona: undefined, movimientos: [], hayMas: false, sinAccesoAlBanco: false };

export interface ConsultaDeLasOpciones {
  sentido: MaybeRefOrGetter<SentidoDelPago>;
  /** El día del pago; decide si la empresa ya llevaba dinero guardado. */
  fecha?: MaybeRefOrGetter<string>;
  /** El proveedor de la compra: el servidor avisa del cheque a nombre de otro. */
  proveedorId?: MaybeRefOrGetter<string | null | undefined>;
}

/** Una respuesta atrasada no pisa a una petición más nueva. */
function usarPeticionDeOpciones({ sentido, fecha, proveedorId }: ConsultaDeLasOpciones) {
  const datos = ref<OpcionesDePago | null>(null);
  const fallo = ref(false);
  /** Con qué se pidió lo que se ve. */
  const deLaLista = ref<{ buscado: string; proveedorId?: string | undefined }>({ buscado: '' });
  let texto = '';
  let ultima = 0;

  async function pedir(nuevo = texto): Promise<void> {
    texto = nuevo;
    const peticion = ++ultima;
    const de = { fecha: toValue(fecha) ?? '', proveedorId: toValue(proveedorId) ?? undefined };
    const respuesta = await apiPagos.opciones(toValue(sentido), nuevo, de).catch(() => null);
    if (peticion !== ultima) return;
    fallo.value = !respuesta;
    if (!respuesta) return;
    datos.value = respuesta;
    deLaLista.value = { buscado: nuevo, proveedorId: de.proveedorId };
  }
  const olvidar = (): void => {
    datos.value = null;
    fallo.value = false;
    deLaLista.value = { buscado: '' };
    texto = '';
  };
  return { datos, fallo, deLaLista, pedir, olvidar };
}

/** Busca cuando se deja de escribir, no con cada tecla. */
function usarBusquedaConEspera(pedir: (texto: string) => Promise<void>) {
  let espera: ReturnType<typeof setTimeout> | undefined;
  if (getCurrentScope()) onScopeDispose(() => clearTimeout(espera));
  return (texto: string): void => {
    clearTimeout(espera);
    espera = setTimeout(() => void pedir(texto), ESPERA_AL_BUSCAR);
  };
}

/** Solo se pide cuando `activas` es verdadero. */
export function usarOpcionesDePago(activas: MaybeRefOrGetter<boolean>, consulta: ConsultaDeLasOpciones) {
  const { datos, fallo, deLaLista, pedir, olvidar } = usarPeticionDeOpciones(consulta);
  watch(
    () => {
      const { sentido, fecha, proveedorId } = consulta;
      return [toValue(activas), toValue(sentido), toValue(fecha), toValue(proveedorId)] as const;
    },
    async ([pedirlas, cual], anterior) => {
      if (anterior && anterior[1] !== cual) olvidar();
      if (pedirlas) await pedir();
    },
    { immediate: true },
  );
  const buscar = usarBusquedaConEspera(pedir);
  const reintentar = () => void pedir();
  return computed<OpcionesDelPago>(() => ({
    ...(datos.value ?? SIN_DATOS),
    ...{ fallo: fallo.value && !datos.value, falloDeBusqueda: fallo.value && !!datos.value },
    ...{ buscado: deLaLista.value.buscado, proveedorDeLaLista: deLaLista.value.proveedorId, buscar, reintentar },
  }));
}
