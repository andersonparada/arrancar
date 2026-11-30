import { computed, onMounted, ref, watch } from 'vue';
import { apiLibro, type LibroDelPeriodo } from '../../servicios/libro.api';
import { opcionesDePeriodoDelLibro, periodoAnterior } from './datos-del-libro';
import { usarPeticionPorPeriodo } from './usar-peticion-por-periodo';

/** El libro del período escogido (el mes anterior al abrir). */
export function usarLibro() {
  const periodo = ref(periodoAnterior(new Date()));
  const peticion = usarPeticionPorPeriodo<LibroDelPeriodo>(
    (mes) => apiLibro.obtener(mes),
    'No se pudo cargar el libro de ventas.',
  );
  const recargar = () => peticion.cargar(periodo.value);
  watch(periodo, () => void recargar());
  onMounted(recargar);

  return {
    periodo,
    libro: peticion.datos,
    cargando: peticion.cargando,
    opcionesDePeriodo: computed(() => opcionesDePeriodoDelLibro(new Date(), periodo.value)),
    recargar,
  };
}
