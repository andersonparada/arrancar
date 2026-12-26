import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type {
  AsuetoDeLaSemana,
  CuadrillaParaElDia,
  PersonaDeLaPantalla,
} from '../../servicios/dias-de-cuadrilla.tipos';
import { hoyEnIso } from '../labores/formatos';
import { conAsuetos, diasDeLaSemana } from './hoja-semanal';

/** Los asuetos de la semana que se imprime; si no llegan, la hoja sale sin señalarlos y se avisa. */
function usarAsuetosDeLaSemana(cuadrillaId: () => string | null, lunes: () => string) {
  const asuetos = ref<AsuetoDeLaSemana[]>([]);
  watch(
    [cuadrillaId, lunes],
    async ([id, desde]) => {
      asuetos.value = [];
      if (!id) return;
      try {
        const llegados = await apiDiasDeCuadrilla.asuetos(id, desde);
        if (cuadrillaId() === id && lunes() === desde) asuetos.value = llegados;
      } catch {
        usarAvisos().error('No se pudieron traer los asuetos de la semana: márquelos a mano en la hoja.');
      }
    },
    { immediate: true },
  );
  return asuetos;
}

/** La gente que hoy propone la pantalla de El día para la cuadrilla elegida. */
function usarPersonasDeLaHoja(cuadrilla: Ref<CuadrillaParaElDia | null>, cuadrillaId: Ref<string | null>) {
  const personas = ref<PersonaDeLaPantalla[]>([]);
  watch(cuadrilla, async (elegida) => {
    personas.value = [];
    if (!elegida) return;
    const consulta = { cuadrillaId: elegida.id, localidadId: elegida.localidadId, fecha: hoyEnIso() };
    try {
      const pantalla = await apiDiasDeCuadrilla.pantalla(consulta);
      if (cuadrillaId.value === elegida.id) personas.value = pantalla.personas;
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo traer la gente de la cuadrilla.');
    }
  });
  return personas;
}

/** La gente de la cuadrilla como la propone hoy la pantalla de El día, en su mismo orden. */
export function usarHojaSemanal() {
  const pedida = useRoute()?.query.cuadrillaId;
  const cuadrillaId = ref<string | null>(typeof pedida === 'string' ? pedida : null);
  const fecha = ref(hoyEnIso());
  const traer = () => apiDiasDeCuadrilla.cuadrillas();
  const carga = usarCarga<CuadrillaParaElDia[]>(traer, [], 'No se pudieron traer las cuadrillas.');
  const cuadrilla = computed(() => carga.datos.value.find((c) => c.id === cuadrillaId.value) ?? null);
  const personas = usarPersonasDeLaHoja(cuadrilla, cuadrillaId);

  const semana = computed(() => diasDeLaSemana(fecha.value || hoyEnIso()));
  const asuetos = usarAsuetosDeLaSemana(
    () => cuadrillaId.value,
    () => semana.value[0]!.fecha,
  );
  const dias = computed(() => conAsuetos(semana.value, asuetos.value));
  return { cuadrillas: carga.datos, cuadrilla, cuadrillaId, fecha, dias, personas };
}
