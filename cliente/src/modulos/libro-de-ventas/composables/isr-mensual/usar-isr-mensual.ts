import { computed, onMounted, ref, watch } from 'vue';
import { apiIsrMensual, type IsrMensual } from '../../servicios/isr-mensual.api';
import { opcionesDePeriodoDelLibro, periodoAnterior } from '../libro/datos-del-libro';
import { usarPeticionPorPeriodo } from '../libro/usar-peticion-por-periodo';
import { conteoPorVista, filasDeLaVista, type VistaDeFilas } from './datos-del-isr';

/** El ISR mensual del período escogido (el mes anterior al abrir) y la pestaña de facturas que se mira. */
export function usarIsrMensual() {
  const periodo = ref(periodoAnterior(new Date()));
  const vista = ref<VistaDeFilas>('todas');
  const peticion = usarPeticionPorPeriodo<IsrMensual>(
    (mes) => apiIsrMensual.obtener(mes),
    'No se pudieron cargar los datos del ISR mensual.',
  );
  const recargar = () => peticion.cargar(periodo.value);
  watch(periodo, () => {
    vista.value = 'todas';
    void recargar();
  });
  onMounted(recargar);

  return {
    periodo,
    datos: peticion.datos,
    cargando: peticion.cargando,
    vista,
    opcionesDePeriodo: computed(() => opcionesDePeriodoDelLibro(new Date(), periodo.value)),
    filasVisibles: computed(() => filasDeLaVista(peticion.datos.value?.filas ?? [], vista.value)),
    conteo: computed(() => conteoPorVista(peticion.datos.value?.filas ?? [])),
    recargar,
  };
}
