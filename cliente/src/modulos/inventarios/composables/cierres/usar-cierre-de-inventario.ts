import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCierres, type EstadoDeCierres } from '../../servicios/cierres.api';
import { cierresRecientesPrimero, mesReabrible } from './logica-de-cierre';
import { usarReaperturaDelMes } from './usar-reapertura-del-mes';
import { usarRevisionDelMes } from './usar-revision-del-mes';

const SIN_CIERRES: EstadoDeCierres = { siguienteMes: null, cierres: [] };

/** La pantalla del cierre de inventario: el mes por cerrar, los meses cerrados, revisar y cerrar, y reabrir. */
export function usarCierreDeInventario() {
  const {
    datos: estado,
    cargando,
    fallo,
    cargar,
  } = usarCarga(() => apiCierres.estado(), SIN_CIERRES, 'No se pudo cargar el cierre de inventario.');
  const cierres = computed(() => cierresRecientesPrimero(estado.value.cierres));
  const reabrible = computed(() => mesReabrible(estado.value.cierres));
  const revision = usarRevisionDelMes(cargar);
  const reapertura = usarReaperturaDelMes(cargar);

  return { estado, cierres, reabrible, cargando, fallo, cargar, revision, reapertura };
}
