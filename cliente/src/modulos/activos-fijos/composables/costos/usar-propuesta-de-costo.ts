import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCostos, type PropuestaDeCostoManual } from '../../servicios/costos.api';
import type { EdicionDeCosto } from './edicion-de-costo';

const SIN_PROPUESTA: PropuestaDeCostoManual = {
  procedenciaPropuesta: 'ninguna',
  pideConcepto: false,
  conceptoPropuestoId: null,
  conceptos: [],
};

/**
 * Lo que pide un costo manual en este activo. Se vuelve a traer al abrir la ventana y al cambiar la clase, porque el
 * concepto propuesto depende de ella; el concepto que el usuario eligió no se toca.
 */
export function usarPropuestaDeCosto(activoId: string, edicion: Ref<EdicionDeCosto>, abierta: Ref<boolean>) {
  const avisos = usarAvisos();
  const propuesta = ref<PropuestaDeCostoManual>(SIN_PROPUESTA);
  let propuesto: string | null = null;

  async function traer(): Promise<void> {
    if (!abierta.value) return;
    const clase = edicion.value.claseDeCosto;
    try {
      const nueva = await apiCostos.proponer(activoId, clase);
      if (clase !== edicion.value.claseDeCosto) return;
      propuesta.value = nueva;
      if (edicion.value.conceptoDeGastoId === propuesto) edicion.value.conceptoDeGastoId = nueva.conceptoPropuestoId;
      propuesto = nueva.conceptoPropuestoId;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar lo que pide este costo.');
    }
  }

  watch([abierta, () => edicion.value.claseDeCosto], () => void traer());
  const limpiar = (): void => {
    propuesto = null;
    propuesta.value = SIN_PROPUESTA;
  };

  return { propuesta, limpiar };
}
