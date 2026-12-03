import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCajas, type Caja } from '../../servicios/cajas.api';
import { apiTurnos, type Turno } from '../../servicios/turnos.api';
import { masRecientesPrimero, opcionesDeCajas } from './edicion-de-turno';

/** Los turnos que se ven (por omisión, los abiertos) y los filtros para cambiarlos. */
export function usarListaDeTurnos() {
  const sesion = usarSesion();
  const estado = ref<'abierto' | 'cerrado' | null>('abierto');
  const cajaId = ref<string | null>(null);
  const { datos, cargando, cargar } = usarCarga(
    () => apiTurnos.listar({ cajaId: cajaId.value, estado: estado.value }),
    [] as Turno[],
    'No se pudieron cargar los turnos.',
  );
  const { datos: cajas } = usarCarga(
    async () => (sesion.puede('cuentas-por-cobrar.cajas.ver') ? apiCajas.listar() : []),
    [] as Caja[],
    'No se pudieron cargar las cajas.',
  );
  watch([estado, cajaId], () => void cargar());

  return {
    turnos: computed(() => masRecientesPrimero(datos.value)),
    cargando,
    recargar: cargar,
    estado,
    cajaId,
    opcionesDeCajas: computed(() => opcionesDeCajas(cajas.value, 'Todas las cajas')),
    hayFiltros: computed(() => estado.value !== 'abierto' || cajaId.value !== null),
  };
}
