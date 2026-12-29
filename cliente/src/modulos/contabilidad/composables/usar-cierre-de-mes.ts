import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPeriodos, type EstadoDeLosPeriodos } from '../servicios/periodos.api';
import { agruparPorEjercicio, puedeReabrirse } from './logica-de-cierre';
import { usarReaperturaDeMes, usarRegeneracionDeMes } from './usar-acciones-de-periodo';
import { usarRevisionDeMes } from './usar-revision-de-mes';

const SIN_PERIODOS: EstadoDeLosPeriodos = {
  siguienteMes: null,
  mesPendienteAnterior: null,
  ultimoCerrado: null,
  ejercicioPorCerrar: null,
  ejercicioReabrible: null,
  periodos: [],
};

/** La pantalla del cierre de mes: lo que toca cerrar, los períodos por ejercicio, y revisar, cerrar, reabrir y regenerar. */
export function usarCierreDeMes() {
  const {
    datos: estado,
    cargando,
    fallo,
    cargar,
  } = usarCarga(() => apiPeriodos.estado(), SIN_PERIODOS, 'No se pudo cargar el cierre de mes.');
  const ejercicios = computed(() => agruparPorEjercicio(estado.value.periodos));
  const reabrible = (periodo: EstadoDeLosPeriodos['periodos'][number]) =>
    puedeReabrirse(periodo, estado.value.ultimoCerrado);

  return {
    estado,
    ejercicios,
    cargando,
    fallo,
    cargar,
    reabrible,
    revision: usarRevisionDeMes(cargar),
    reapertura: usarReaperturaDeMes(cargar),
    regeneracion: usarRegeneracionDeMes(cargar),
  };
}
