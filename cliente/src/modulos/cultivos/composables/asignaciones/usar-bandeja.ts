import { computed, reactive, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAsignaciones, type Bandeja } from '../../servicios/asignaciones.api';
import { coincide, textoDeLinea, textoDeMovimiento } from './detalles-de-asignacion';

const BANDEJA_VACIA: Bandeja = {
  lineas: [],
  movimientos: [],
  ofrece: { libro: false, bancos: false },
  avisoSinFactura: '',
};

/** Las fechas se piden al servidor; la búsqueda se aplica sobre lo que ya llegó, para que escribir sea inmediato. */
function usarFiltrosDeBandeja() {
  const filtros = reactive({ desde: null as string | null, hasta: null as string | null });
  const busqueda = ref('');
  const hayFiltros = computed(() => !!(filtros.desde || filtros.hasta || busqueda.value.trim()));
  const limpiar = () => {
    Object.assign(filtros, { desde: null, hasta: null });
    busqueda.value = '';
  };
  return { filtros, busqueda, hayFiltros, limpiar };
}

/** La bandeja de costos por asignar con sus filtros: fechas y búsqueda (proveedor, documento, concepto, beneficiario). */
export function usarBandeja() {
  const filtrado = usarFiltrosDeBandeja();
  const { filtros, busqueda } = filtrado;
  const { datos, cargando, fallo, cargar } = usarCarga(
    () => apiAsignaciones.bandeja(filtros),
    BANDEJA_VACIA,
    'No se pudo cargar la bandeja de costos.',
  );
  watch(filtros, () => void cargar());
  const lineas = computed(() => datos.value.lineas.filter((linea) => coincide(busqueda.value, textoDeLinea(linea))));
  const movimientos = computed(() =>
    datos.value.movimientos.filter((movimiento) => coincide(busqueda.value, textoDeMovimiento(movimiento))),
  );
  return { ...filtrado, datos, lineas, movimientos, cargando, fallo, cargar };
}
