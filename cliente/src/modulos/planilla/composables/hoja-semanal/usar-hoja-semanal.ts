import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { CuadrillaParaElDia, PersonaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';
import { hoyEnIso } from '../labores/formatos';
import { diasDeLaSemana } from './hoja-semanal';

/** La gente de la cuadrilla como la propone hoy la pantalla de El día, en su mismo orden. */
export function usarHojaSemanal() {
  const avisos = usarAvisos();
  const pedida = useRoute()?.query.cuadrillaId;
  const cuadrillaId = ref<string | null>(typeof pedida === 'string' ? pedida : null);
  const fecha = ref(hoyEnIso());
  const personas = ref<PersonaDeLaPantalla[]>([]);
  const traer = () => apiDiasDeCuadrilla.cuadrillas();
  const carga = usarCarga<CuadrillaParaElDia[]>(traer, [], 'No se pudieron traer las cuadrillas.');
  const cuadrilla = computed(() => carga.datos.value.find((c) => c.id === cuadrillaId.value) ?? null);

  watch(cuadrilla, async (elegida) => {
    personas.value = [];
    if (!elegida) return;
    const consulta = { cuadrillaId: elegida.id, localidadId: elegida.localidadId, fecha: hoyEnIso() };
    try {
      const pantalla = await apiDiasDeCuadrilla.pantalla(consulta);
      if (cuadrillaId.value === elegida.id) personas.value = pantalla.personas;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo traer la gente de la cuadrilla.');
    }
  });

  const dias = computed(() => diasDeLaSemana(fecha.value || hoyEnIso()));
  return { cuadrillas: carga.datos, cuadrilla, cuadrillaId, fecha, dias, personas };
}
