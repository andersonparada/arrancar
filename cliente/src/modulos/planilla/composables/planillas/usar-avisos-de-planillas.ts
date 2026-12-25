import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPlanillas, type LaboresSinPlanilla } from '../../servicios/planillas.api';
import { avisoDeLaboresSinPlanilla } from './aviso-de-labores-sin-planilla';
import { usarAvisoDeReserva } from './usar-aviso-de-reserva';

const NADA: LaboresSinPlanilla = { hasta: '', labores: 0, incompletas: 0, estimado: null };

/** Lo que se avisa junto a las planillas: las labores sin pagar de meses anteriores y la reserva sin decidir. */
export function usarAvisosDePlanillas() {
  const reserva = usarAvisoDeReserva();
  const { datos } = usarCarga(
    () => apiPlanillas.laboresSinPlanilla(),
    NADA,
    'No se pudo revisar si quedan labores sin planilla.',
  );
  return computed(() => [...avisoDeLaboresSinPlanilla(datos.value), ...reserva.value]);
}
