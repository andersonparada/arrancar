import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiEmbargos, type Autorizacion } from '../../servicios/embargos.api';
import { lotesDeLiberaciones } from './lo-revisado';
import { usarDecisionDeAutorizacion } from './usar-decision-de-autorizacion';
import { usarLoteDeLiberaciones } from './usar-lote-de-liberaciones';

export type FiltroDeBandeja = 'pendientes' | 'todas';

const SIN_SOLICITUDES: Autorizacion[] = [];

/** La bandeja de autorizaciones: la lista, abrir una y resolverla. */
export function usarAutorizaciones() {
  const filtro = ref<FiltroDeBandeja>('pendientes');
  const { datos, cargando, fallo, cargar } = usarCarga(
    () => apiEmbargos.autorizaciones(filtro.value === 'pendientes' ? 'solicitada' : null),
    SIN_SOLICITUDES,
    'No se pudieron cargar las autorizaciones.',
  );
  watch(filtro, cargar);
  const decision = usarDecisionDeAutorizacion(cargar);
  const lote = usarLoteDeLiberaciones(cargar);
  const lotes = computed(() => lotesDeLiberaciones(datos.value));
  return { filtro, solicitudes: datos, cargando, fallo, cargar, decision, lote, lotes };
}
