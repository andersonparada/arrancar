import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { MediosParaDevolver } from '../../servicios/tipos-de-saldos';
import { origenesElegidos, type EdicionDeDevolucion, type Origen } from './edicion-de-devolucion';
import { avisosDeDevolucion, medioOriginal, mediosDisponibles } from './medios-de-devolucion';

const CLAVE_DEL_AVISO = 'cuentas-por-cobrar.devoluciones.aviso_de_efectivo_desde';
const AVISO_POR_OMISION = 30000;

interface Fuentes {
  edicion: Ref<EdicionDeDevolucion>;
  origenes: Ref<Origen[]>;
  total: Ref<number>;
  medios: Ref<MediosParaDevolver>;
  cliente: () => string;
}

/**
 * Lo que la pantalla propone y avisa: quién recibe (el cliente), los medios que admiten los saldos marcados (con el
 * original elegido de entrada) y lo que conviene saber antes de devolver.
 */
export function usarSugerencias({ edicion, origenes, total, medios, cliente }: Fuentes) {
  const sesion = usarSesion();
  const elegidos = computed(() => origenesElegidos(edicion.value, origenes.value));
  const disponibles = computed(() => mediosDisponibles(elegidos.value, medios.value));
  const sugerido = computed(() => medioOriginal(elegidos.value, disponibles.value));
  watch([sugerido, disponibles], ([nuevo, admitidos], [anterior]) => {
    const { medio } = edicion.value;
    if (!medio || medio === anterior || !admitidos.includes(medio)) edicion.value.medio = nuevo;
  });
  watch(cliente, (nombre) => (edicion.value.recibidoPor = nombre), { immediate: true });
  const avisos = computed(() =>
    avisosDeDevolucion({
      ...medios.value,
      elegidos: elegidos.value,
      medio: edicion.value.medio,
      totalCentavos: total.value,
      avisoDesdeCentavos: Math.round(sesion.config(CLAVE_DEL_AVISO, AVISO_POR_OMISION) * 100),
    }),
  );
  return { disponibles, avisos };
}
